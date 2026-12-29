// Creates machines, either empty ones or from the files of the user (see MachineFactory.cpp)

import { fetchBytes } from '../emulator/core';
import { aros, diagRom, kickSlopStart, type BundledRom } from '../amiga/roms';
import { floppyModels, originalRom } from '../amiga/models';
import { programCartridge } from '../c64/cartridge';
import { originalRom as originalC64Rom, originalRoms } from '../c64/roms';
import { preferences } from '../preferences.svelte';
import { romLibrary, type RomInfo } from './roms.svelte';
import { romFile, scriptFile, type Rom } from '../emulator/script';
import { encode, now, stripIllegalCharacters, type Manifest, type Platform, type RVMFile } from './rvm';

// The model is a ModelPreset. The ROM 'native' is the original one of the model.
export type Spec = { platform: 'AMIGA' | 'C64', model: string, rom: string, name: string };
export type NewMachine = { manifest: Manifest, files: RVMFile[] };

type NewPlatform = Spec['platform'];
type Medium = { name: string, data: Uint8Array<ArrayBuffer> };

const suffixes: Record<NewPlatform, string[]> = {
    AMIGA: ['adf', 'adz', 'dms'],
    C64: ['d64', 'g64', 't64', 'prg', 'p00', 'crt', 'tap']
};

// Larger files are something else
const maxSize: Record<NewPlatform, number> = { AMIGA: 8 * 1024 * 1024, C64: 16 * 1024 * 1024 };

const suffixOf = (name: string) => name.match(/\.([^.]*)$/)?.[1].toLowerCase() ?? '';

// Derives the name of a machine from the name of a file. Drops disk numbers, such as "disk1" or "(Disk 2 of 3)".
export function machineName(file: string) {
    const name = file.replace(/\.[^.]*$/, '').replaceAll('_', ' ')
        .replace(/[\s-]*[([]?\s*disk\s*\d+(\s*of\s*\d+)?\s*[)\]]?\s*$/i, '');
    return stripIllegalCharacters(name) || 'Untitled';
}

// Finds the computer the files are made for. Throws an exception with the reason if they can't be used.
function platformOf(files: File[]): NewPlatform {

    const platforms = files.map(({ name, size }) => {
        const suffix = suffixOf(name);
        if (suffix === 'a26') throw new Error(`${name} is made for the Atari 2600, for which no machines can be created yet. Open one of the Atari showcases, and drop the file there.`);
        const platform = (['AMIGA', 'C64'] as const).find((platform) => suffixes[platform].includes(suffix));
        if (!platform) throw new Error(`${name} can't be used. Please choose an Amiga disk (ADF, ADZ, or DMS), or a disk, program, tape, or cartridge of the C64 (D64, G64, T64, PRG, P00, TAP, or CRT).`);
        if (size > maxSize[platform]) throw new Error(`${name} is too large.`);
        return platform;
    });
    if (new Set(platforms).size > 1) throw new Error('These files are made for different computers. Please choose the files of one computer.');
    return platforms[0];
}

const bundled = async ({ rom, ext }: BundledRom) =>
    Promise.all([rom, ...ext ? [ext] : []].map(async ({ path, crc }) => ({ crc, data: await fetchBytes(path) })));

const readRoms = (roms: RomInfo[]): Promise<Rom[]> => Promise.all(roms.map(async (rom) => ({ crc: rom.crc, data: await romLibrary.read(rom) })));
const romFiles = (roms: Rom[]): RVMFile[] => roms.map(({ crc, data }) => ({ path: romFile(crc), data }));

// Returns the ROMs of a new Amiga, and the beginning of its setup script. AROS replaces a missing original ROM.
async function amigaSetup(preset: string, rom: string) {

    await romLibrary.ready;
    const original = rom === 'native' && originalRom(floppyModels.find((model) => model.preset === preset)!, romLibrary.roms);
    const free = rom === 'kickslopstart' ? kickSlopStart : rom === 'diag' ? diagRom : aros;
    const roms = original ? await readRoms([original]) : await bundled(free);

    return { roms, lines: [
        '# Created with Silicium Online', '',
        `amiga init ${preset}`, '',

        // AROS needs more memory than the original Kickstart. The early models can't use it without the ECS Agnus.
        ...!original && free === aros && ['A500', 'A1000', 'A2000'].includes(preset)
            ? ['agnus set REVISION ECS_1MB', 'mem set CHIP_RAM 1024', 'mem set SLOW_RAM 512', ''] : [],
        ...roms.map(({ crc }, i) => `mem load ${i ? 'ext' : 'rom'} crc=${crc}`), ''
    ] };
}

// Returns the ROMs of a new C64, and the beginning of its setup script. The Open ROMs are a part of the emulator.
// There is no free replacement for the ROM of the drives, so the original one is always used if the user owns it.
async function c64Setup(preset: string, rom: string) {

    await romLibrary.ready;
    const originals = rom === 'native' && originalRoms(romLibrary.roms);
    const driveRom = originalC64Rom('C64_VC1541', romLibrary.roms);
    const roms = await readRoms(originals || (driveRom ? [driveRom] : []));

    return { roms, lines: [
        '# Created with Silicium Online', '',
        ...originals ? [] : ['mem load openroms'],
        ...roms.map(({ crc }) => `mem load rom crc=${crc}`), '',
        `c64 init ${preset}`, '',
        ...driveRom ? ['drive8 set CONNECT true', ''] : []
    ] };
}

function newManifest(platform: Platform, name: string): Manifest {
    const time = now();
    return { format: 'retro-virtual-machine', version: '0.1b1', platform, name, created: time, modified: time, generation: 1 };
}

// Creates a machine without any media
export async function emptyMachine({ platform, model, rom, name }: Spec): Promise<NewMachine> {
    const { roms, lines } = await (platform === 'AMIGA' ? amigaSetup : c64Setup)(model, rom);
    return { manifest: newManifest(platform, name), files: [...romFiles(roms), { path: scriptFile, data: encode(lines.join('\n')) }] };
}

// Inserts the first disk of an Amiga
function amigaMedia([disk]: Medium[]) {
    const df0 = 'df0.' + suffixOf(disk.name);
    return { files: [{ path: `workspace/${df0}`, data: disk.data }], lines: [`df0 insert ${df0}`] };
}

// Inserts the first disk, tape, and cartridge of a C64. Only cartridges start on their own, so a program becomes
// a cartridge, unless there is one already. If that isn't possible, it is put on a disk.
function c64Media(media: Medium[]) {

    const files: RVMFile[] = [];
    const lines: string[] = [];
    const used = new Set<string>();

    function insert(device: string, command: string, suffix: string, data: Uint8Array<ArrayBuffer>) {
        if (used.has(device)) return;
        used.add(device);
        files.push({ path: `workspace/${device}.${suffix}`, data });
        lines.push(`${device} ${command} ${device}.${suffix}`);
    }

    const isProgram = ({ name }: Medium) => ['prg', 'p00'].includes(suffixOf(name));
    for (const { name, data } of media.filter((medium) => !isProgram(medium))) {
        switch (suffixOf(name)) {
            case 'tap': insert('datasette', 'insert', 'tap', data); break;
            case 'crt': insert('expansion', 'attach', 'crt', data); break;
            default:    insert('drive8', 'insert', suffixOf(name), data);
        }
    }

    // Real disks and cartridges take precedence
    for (const { name, data } of media.filter(isProgram)) {
        const cartridge = used.has('expansion') ? undefined : programCartridge(name.replace(/\.[^.]*$/, ''), data);
        if (cartridge) insert('expansion', 'attach', 'crt', cartridge); else insert('drive8', 'insert', suffixOf(name), data);
    }
    return { files, lines };
}

// Creates a machine for the files of the user
export async function machineFromFiles(files: File[]): Promise<NewMachine> {

    const platform = platformOf(files);

    // Sort them naturally, so that "disk2" comes before "disk10"
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    const sorted = [...files].sort((a, b) => collator.compare(a.name, b.name));
    const media = await Promise.all(sorted.map(async (file) => ({ name: file.name, data: new Uint8Array(await file.arrayBuffer()) })));

    const { amigaModel, amigaRom, c64Model, c64Rom } = preferences.emulator;
    const { roms, lines } = await (platform === 'AMIGA' ? amigaSetup(amigaModel, amigaRom) : c64Setup(c64Model, c64Rom));
    const inserted = platform === 'AMIGA' ? amigaMedia(media) : c64Media(media);

    const result: RVMFile[] = [
        ...romFiles(roms),
        ...inserted.files,
        { path: scriptFile, data: encode([...lines, ...inserted.lines, ''].join('\n')) }
    ];

    // Keep all files in the media folder. Two of them may have the same name.
    const taken = new Set<string>();
    for (const { name, data } of media) {
        const [, base, suffix] = (stripIllegalCharacters(name).replace(/^\.+/, '') || 'disk').match(/^(.*?)(\.[^.]*)?$/)!;
        let path = base + (suffix ?? '');
        for (let nr = 2; taken.has(path.toLowerCase()); nr++) path = `${base} ${nr}${suffix ?? ''}`;
        taken.add(path.toLowerCase());
        result.push({ path: `media/${path}`, data });
    }

    return { manifest: newManifest(platform, machineName(media[0].name)), files: result };
}
