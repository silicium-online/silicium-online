// Writes modified disks, settings, and ROMs back into the setup script of a machine
//
// Only the workspace changes. The files in the media folder are the originals of the user.

import { encode, type RVMFile } from '../hub/rvm';
import { findDisks, replaceDisks, resolveRom, romFile, scriptFile, updateSettings, type Changes, type ModifiedDisk, type Rom } from '../emulator/script';

// Matches 'mem load openroms', 'mem load rom kernal.bin', and 'try { mem load rom crc=DBE3E7C7 }'
const romPattern = /^\s*(?:try\s*\{\s*)?mem\s+load\s+(?:openroms|rom\s+(.+?))\s*\}?\s*(?:#.*)?$/i;

// Replaces the lines that load the ROMs. They have to come first, because a drive can only be connected if its
// ROM is present. Older versions of the desktop app write them at the end.
function placeRoms(lines: string[], roms: string[]) {
    const first = lines.findIndex((line) => line.trim() && !line.trim().startsWith('#'));
    const kept = lines.filter((line) => !romPattern.test(line));
    kept.splice(first < 0 ? kept.length : first, 0, ...roms);
    return kept;
}

const romLines = (lines: string[]) => lines.filter((line) => romPattern.test(line));

// Prepares the script for the emulator. The stored script doesn't change.
export function loadRomsFirst(files: RVMFile[]): RVMFile[] {
    return files.map((file) => {
        if (file.path !== scriptFile) return file;
        const lines = new TextDecoder().decode(file.data).split('\n');
        return { ...file, data: encode(placeRoms(lines, romLines(lines)).join('\n')) };
    });
}

// Matches lines such as 'drive8 insert drive8.g64' and 'try { drive9 newdisk CBM }'
const diskPattern = /^(\s*(?:try\s*\{\s*)?)(drive[89])\s+(insert|newdisk)\s+(.+?)(\s*\}?\s*)$/;

// The drives that contain a disk when the machine starts
export const drivesWithDisk = (script: string) => new Set(findDisks(script.split('\n'), diskPattern).map(({ drive }) => drive));

// Writes modified disks into the workspace. As in the desktop app, they become G64 files, which can store any disk.
export const storeDisks = (script: string, paths: string[], disks: ModifiedDisk[]) =>
    replaceDisks(script, paths, disks, diskPattern, () => ({ suffix: '.g64', command: 'insert' }));

// Updates the settings in the script. 'paths' are the files of the machine. 'roms' is only given if the ROMs
// have changed. The Open ROMs are a part of the emulator, so they don't have to be stored.
export function storeSettings(script: string, paths: string[], settings: string[], roms?: { openRoms: boolean, files: Rom[] }): Changes {

    const lines = script.split('\n');
    updateSettings(lines, settings);
    if (!roms) return { script: placeRoms(lines, romLines(lines)).join('\n'), files: [], removed: [] };

    const added = roms.files.map(({ crc }) => `try { mem load rom crc=${crc} }`);
    if (roms.openRoms) added.unshift('mem load openroms');
    const files = roms.files.map(({ crc, data }) => ({ path: romFile(crc), data }));

    // Remove the files that are no longer needed
    const known = new Set(paths);
    const needed = new Set(files.map(({ path }) => path));
    const removed = lines.flatMap((line) => line.match(romPattern)?.[1] ?? []).map(resolveRom)
        .filter((path) => path.startsWith('workspace/') && known.has(path) && !needed.has(path));

    return { script: placeRoms(lines, added).join('\n'), files, removed: [...new Set(removed)] };
}
