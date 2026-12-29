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

// The model is a ModelPreset or the TV standard of an Atari. The ROM 'native' is the original one of the model.
export type Spec = { platform: Platform, model: string, rom: string, name: string };
export type NewMachine = { manifest: Manifest, files: RVMFile[] };

type Medium = { name: string, data: Uint8Array<ArrayBuffer> };

const suffixes: Record<Platform, string[]> = {
    AMIGA: ['adf', 'adz', 'dms'],
    C64: ['d64', 'g64', 't64', 'prg', 'p00', 'crt', 'tap'],
    ATARI2600: ['a26', 'bin']
};

// Larger files are something else
const maxSize: Record<Platform, number> = { AMIGA: 8 * 1024 * 1024, C64: 16 * 1024 * 1024, ATARI2600: 512 * 1024 };

const suffixOf = (name: string) => name.match(/\.([^.]*)$/)?.[1].toLowerCase() ?? '';

// Derives the name of a machine from the name of a file. Drops disk numbers, such as "disk1" or "(Disk 2 of 3)".
export function machineName(file: string) {
    const name = file.replace(/\.[^.]*$/, '').replaceAll('_', ' ')
        .replace(/[\s-]*[([]?\s*disk\s*\d+(\s*of\s*\d+)?\s*[)\]]?\s*$/i, '');
    return stripIllegalCharacters(name) || 'Untitled';
}

// Many programs use BIN files, so they have to look like a cartridge of the Atari (see isAtariCartridge())
async function isAtariCartridge(file: File) {

    if (file.size < 2048 || file.size % 1024) return false;
    const start = new DataView(await file.slice(0, 4).arrayBuffer());
    const vectors = new DataView(await file.slice(-4).arrayBuffer());
    const reset = vectors.getUint16(0, true);

    // Exclude the Kernal and character ROMs of the C64, and the Kickstart ROMs of the Amiga
    if (file.size === 8192 && reset === 0xfce2 || start.getUint32(0) === 0x3c666e6e || start.getUint16(2) === 0x4ef9) return false;

    // The program starts in the cartridge, i.e., at an address with bit 12 set
    return (reset & 0x1000) !== 0;
}

// Finds the computer the files are made for. Throws an exception with the reason if they can't be used.
async function platformOf(files: File[]): Promise<Platform> {

    const platforms = await Promise.all(files.map(async (file) => {
        const { name, size } = file;
        const suffix = suffixOf(name);
        const platform = (['AMIGA', 'C64', 'ATARI2600'] as const).find((platform) => suffixes[platform].includes(suffix));
        if (!platform) throw new Error(`${name} can't be used. Please choose an Amiga disk (ADF, ADZ, or DMS), a disk, program, tape, or cartridge of the C64 (D64, G64, T64, PRG, P00, TAP, or CRT), or a cartridge of the Atari 2600 (A26 or BIN).`);
        if (size > maxSize[platform]) throw new Error(`${name} is too large.`);
        if (suffix === 'bin' && !await isAtariCartridge(file)) throw new Error(`${name} is no cartridge of the Atari 2600. ROMs are added in the settings of a machine.`);
        return platform;
    }));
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

// Returns the beginning of the setup script of a new Atari, which needs no ROMs
async function atariSetup() { return { roms: [] as Rom[], lines: ['# Created with Silicium Online', ''] }; }

// Selects the TV standard. Attaching a cartridge does this, too, so these lines have to be the last ones.
const atariModel = (model: string) => model === 'AUTO' ? [] : ['tia set AUTO_DETECT false', `tia set REVISION ${model}`, ''];

const setup = (platform: Platform, model: string, rom: string) =>
    platform === 'AMIGA' ? amigaSetup(model, rom) : platform === 'C64' ? c64Setup(model, rom) : atariSetup();

function newManifest(platform: Platform, name: string): Manifest {
    const time = now();
    return { format: 'retro-virtual-machine', version: '0.1b1', platform, name, created: time, modified: time, generation: 1 };
}

// Creates a machine without any media
export async function emptyMachine({ platform, model, rom, name }: Spec): Promise<NewMachine> {
    const { roms, lines } = await setup(platform, model, rom);
    if (platform === 'ATARI2600') lines.push(...atariModel(model));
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

// Attaches the first cartridge of an Atari. It keeps its name, because the emulator takes the title of an unknown game
// from there. Characters with a meaning in a script are replaced.
function atariMedia([cartridge]: Medium[], model: string) {
    const name = stripIllegalCharacters(cartridge.name).replace(/^\.+/, '').replace(/[{}#]/g, '_');
    return { files: [{ path: `workspace/${name}`, data: cartridge.data }], lines: [`cartridge attach "${name}"`, '', ...atariModel(model)] };
}

// Creates a machine for the files of the user
export async function machineFromFiles(files: File[]): Promise<NewMachine> {

    const platform = await platformOf(files);

    // Sort them naturally, so that "disk2" comes before "disk10"
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    const sorted = [...files].sort((a, b) => collator.compare(a.name, b.name));
    const media = await Promise.all(sorted.map(async (file) => ({ name: file.name, data: new Uint8Array(await file.arrayBuffer()) })));

    const { amigaModel, amigaRom, c64Model, c64Rom, atariModel } = preferences.emulator;
    const [model, rom] = { AMIGA: [amigaModel, amigaRom], C64: [c64Model, c64Rom], ATARI2600: [atariModel, ''] }[platform];
    const { roms, lines } = await setup(platform, model, rom);
    const inserted = platform === 'AMIGA' ? amigaMedia(media) : platform === 'C64' ? c64Media(media) : atariMedia(media, model);

    const result: RVMFile[] = [
        ...romFiles(roms),
        ...inserted.files,
        { path: scriptFile, data: encode([...lines, ...inserted.lines, ...inserted.lines.at(-1) ? [''] : []].join('\n')) }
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
