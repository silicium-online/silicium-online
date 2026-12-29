// Creates machines, either empty ones or from the files of the user (see MachineFactory.cpp)

import { fetchBytes } from '../emulator/core';
import { aros, diagRom, kickSlopStart, type BundledRom } from '../amiga/roms';
import { floppyModels, originalRom } from '../amiga/models';
import { originalRoms } from '../c64/roms';
import { preferences } from '../preferences.svelte';
import { romLibrary, type RomInfo } from './roms.svelte';
import { romFile, scriptFile, type Rom } from '../emulator/script';
import { encode, now, stripIllegalCharacters, type Manifest, type Platform, type RVMFile } from './rvm';

// The model is a ModelPreset. The ROM 'native' is the original one of the model.
export type Spec = { platform: 'AMIGA' | 'C64', model: string, rom: string, name: string };
export type NewMachine = { manifest: Manifest, files: RVMFile[] };

const amigaDisks = ['adf', 'adz', 'dms'];
const c64Media = ['d64', 'g64', 't64', 'prg', 'p00', 'crt', 'tap'];

// Larger files are no floppy disks
const maxDiskSize = 8 * 1024 * 1024;

const suffixOf = (name: string) => name.match(/\.([^.]*)$/)?.[1].toLowerCase() ?? '';

// Derives the name of a machine from the name of a file. Drops disk numbers, such as "disk1" or "(Disk 2 of 3)".
export function machineName(file: string) {
    const name = file.replace(/\.[^.]*$/, '').replaceAll('_', ' ')
        .replace(/[\s-]*[([]?\s*disk\s*\d+(\s*of\s*\d+)?\s*[)\]]?\s*$/i, '');
    return stripIllegalCharacters(name) || 'Untitled';
}

// Checks if files can be used for a new machine. Throws an exception with the reason if they can't.
function checkFiles(files: File[]) {
    for (const { name, size } of files) {
        const suffix = suffixOf(name);
        if (c64Media.includes(suffix)) throw new Error(`${name} is made for the C64. Start a C64 first, and drop the file there.`);
        if (suffix === 'a26') throw new Error(`${name} is made for the Atari 2600, which is not supported yet.`);
        if (!amigaDisks.includes(suffix)) throw new Error(`${name} can't be used. Please choose an Amiga disk (ADF, ADZ, or DMS).`);
        if (size > maxDiskSize) throw new Error(`${name} is not a floppy disk.`);
    }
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
async function c64Setup(preset: string, rom: string) {

    await romLibrary.ready;
    const originals = rom === 'native' && originalRoms(romLibrary.roms);
    const roms = originals ? await readRoms(originals) : [];

    return { roms, lines: [
        '# Created with Silicium Online', '',
        ...originals ? roms.map(({ crc }) => `mem load rom crc=${crc}`) : ['mem load openroms'], '',
        `c64 init ${preset}`, ''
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

// Creates an Amiga with all disks. The first one is inserted.
export async function machineFromFiles(files: File[]): Promise<NewMachine> {

    checkFiles(files);

    // Sort them naturally, so that "disk2" comes before "disk10"
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    const sorted = [...files].sort((a, b) => collator.compare(a.name, b.name));
    const disks = await Promise.all(sorted.map(async (file) => ({ name: file.name, data: new Uint8Array(await file.arrayBuffer()) })));
    const { roms, lines } = await amigaSetup(preferences.emulator.amigaModel, preferences.emulator.amigaRom);
    const df0 = 'df0.' + suffixOf(disks[0].name);

    const result: RVMFile[] = [
        ...romFiles(roms),
        { path: `workspace/${df0}`, data: disks[0].data },
        { path: scriptFile, data: encode([...lines, `df0 insert ${df0}`, ''].join('\n')) }
    ];

    // Keep all disks in the media folder. Two files may have the same name.
    const taken = new Set<string>();
    for (const { name, data } of disks) {
        const [, base, suffix] = (stripIllegalCharacters(name).replace(/^\.+/, '') || 'disk.adf').match(/^(.*?)(\.[^.]*)?$/)!;
        let path = base + (suffix ?? '');
        for (let nr = 2; taken.has(path.toLowerCase()); nr++) path = `${base} ${nr}${suffix ?? ''}`;
        taken.add(path.toLowerCase());
        result.push({ path: `media/${path}`, data });
    }

    return { manifest: newManifest('AMIGA', machineName(disks[0].name)), files: result };
}
