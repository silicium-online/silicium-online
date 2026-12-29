// Creates machines from the files of the user (see MachineFactory.cpp)

import { fetchBytes } from '../emulator/core';
import { aros } from '../amiga/roms';
import { encode, now, stripIllegalCharacters, type Manifest, type RVMFile } from './rvm';

const amigaDisks = ['adf', 'adz', 'dms'];
const otherMedia: Record<string, string> = {
    d64: 'the C64', g64: 'the C64', t64: 'the C64', prg: 'the C64', p00: 'the C64', crt: 'the C64', tap: 'the C64', a26: 'the Atari 2600'
};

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
        if (otherMedia[suffix]) throw new Error(`${name} is made for ${otherMedia[suffix]}, which is not supported yet.`);
        if (!amigaDisks.includes(suffix)) throw new Error(`${name} can't be used. Please choose an Amiga disk (ADF, ADZ, or DMS).`);
        if (size > maxDiskSize) throw new Error(`${name} is not a floppy disk.`);
    }
}

// Creates an Amiga with all disks. The first one is inserted.
export async function machineFromFiles(files: File[]): Promise<{ manifest: Manifest, files: RVMFile[] }> {

    checkFiles(files);

    // Sort them naturally, so that "disk2" comes before "disk10"
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    const sorted = [...files].sort((a, b) => collator.compare(a.name, b.name));
    const disks = await Promise.all(sorted.map(async (file) => ({ name: file.name, data: new Uint8Array(await file.arrayBuffer()) })));
    const [rom, ext] = await Promise.all([fetchBytes(aros.rom.path), fetchBytes(aros.ext.path)]);
    const df0 = 'df0.' + suffixOf(disks[0].name);

    const result: RVMFile[] = [
        { path: `workspace/roms/${aros.rom.crc.toLowerCase()}.rom`, data: rom },
        { path: `workspace/roms/${aros.ext.crc.toLowerCase()}.rom`, data: ext },
        { path: `workspace/${df0}`, data: disks[0].data },
        { path: 'workspace/config.retrosh', data: encode([
            '# Created with Silicium Online', '',
            'amiga init A500', '',

            // AROS needs more memory than the original Kickstart
            'mem set CHIP_RAM 1024', 'mem set SLOW_RAM 512', '',
            `mem load rom crc=${aros.rom.crc}`, `mem load ext crc=${aros.ext.crc}`, '',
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
