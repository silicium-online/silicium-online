// Creates machines from the files of the user (see MachineFactory.cpp)

import { fetchBytes } from '../emulator/core';
import { aros, diagRom, kickSlopStart, type BundledRom } from '../amiga/roms';
import { floppyModels, originalRom } from '../amiga/models';
import { preferences } from '../preferences.svelte';
import { romLibrary } from './roms.svelte';
import { encode, now, stripIllegalCharacters, type Manifest, type RVMFile } from './rvm';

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

// Returns the model and the ROMs the user has chosen for new machines. AROS replaces a missing original ROM.
async function quickStart() {

    const { amigaModel, amigaRom } = preferences.emulator;
    const model = floppyModels.find(({ preset }) => preset === amigaModel)!;

    if (amigaRom === 'kickslopstart') return { model, roms: await bundled(kickSlopStart), usesAros: false };
    if (amigaRom === 'diag') return { model, roms: await bundled(diagRom), usesAros: false };
    if (amigaRom === 'native') {
        await romLibrary.ready;
        const rom = originalRom(model, romLibrary.roms);
        if (rom) return { model, roms: [{ crc: rom.crc, data: await romLibrary.read(rom) }], usesAros: false };
    }
    return { model, roms: await bundled(aros), usesAros: true };
}

// Creates an Amiga with all disks. The first one is inserted.
export async function machineFromFiles(files: File[]): Promise<{ manifest: Manifest, files: RVMFile[] }> {

    checkFiles(files);

    // Sort them naturally, so that "disk2" comes before "disk10"
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    const sorted = [...files].sort((a, b) => collator.compare(a.name, b.name));
    const disks = await Promise.all(sorted.map(async (file) => ({ name: file.name, data: new Uint8Array(await file.arrayBuffer()) })));
    const { model: { preset }, roms, usesAros } = await quickStart();
    const df0 = 'df0.' + suffixOf(disks[0].name);

    const result: RVMFile[] = [
        ...roms.map(({ crc, data }) => ({ path: `workspace/roms/${crc.toLowerCase()}.rom`, data })),
        { path: `workspace/${df0}`, data: disks[0].data },
        { path: 'workspace/config.retrosh', data: encode([
            '# Created with Silicium Online', '',
            `amiga init ${preset}`, '',

            // AROS needs more memory than the original Kickstart. The early models can't use it without the ECS Agnus.
            ...usesAros && ['A500', 'A1000', 'A2000'].includes(preset)
                ? ['agnus set REVISION ECS_1MB', 'mem set CHIP_RAM 1024', 'mem set SLOW_RAM 512', ''] : [],
            ...roms.map(({ crc }, i) => `mem load ${i ? 'ext' : 'rom'} crc=${crc}`), '',
            `df0 insert ${df0}`, ''].join('\n')) }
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

    const time = now();
    const manifest: Manifest = {
        format: 'retro-virtual-machine', version: '0.1b1', platform: 'AMIGA', name: machineName(disks[0].name),
        created: time, modified: time, generation: 1
    };
    return { manifest, files: result };
}
