// Finds the disks in the setup script of a machine, and writes modified disks and settings back.
//
// Only the workspace changes. The files in the media folder are the originals of the user.

import { encode, type RVMFile } from '../hub/rvm';
import { configEnd, findDisks, replaceDisks, resolveRom, romFile, scriptFile, settingOf, updateSettings, type Changes, type ModifiedDisk, type Rom } from '../emulator/script';

// Finds lines such as 'df0 insert df0.adf' and 'try { hd0 attach hd0.hdf }'
const pattern = /^(\s*(?:try\s*\{\s*)?)(df[0-3](?=\s+insert)|hd[0-3](?=\s+attach))\s+(\w+)\s+(.+?)(\s*\}?\s*)$/;

const disksOf = (lines: string[]) => findDisks(lines, pattern);

// The drives that contain a disk when the machine starts
export const drivesWithDisk = (script: string) => new Set(disksOf(script.split('\n')).map(({ drive }) => drive));

const isPacked = (path: string) => /\.(adz|hdz)$/i.test(path);

// Unpacks a disk if necessary, because the emulator is built without zlib
export async function unpack(name: string, data: Uint8Array): Promise<{ name: string, data: Uint8Array }> {

    if (!isPacked(name)) return { name, data };
    try {
        const stream = new Blob([data as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream('gzip'));
        const result = new Uint8Array(await new Response(stream).arrayBuffer());
        return { name: name.replace(/adz$/i, 'adf').replace(/hdz$/i, 'hdf'), data: result };
    } catch {
        throw new Error(`${name} is damaged.`);
    }
}

// Replaces the packed disks the machine starts with
export async function unpackDisks(files: RVMFile[]): Promise<RVMFile[]> {

    const script = new TextDecoder().decode(files.find((file) => file.path === scriptFile)?.data);
    const disks: ModifiedDisk[] = [];
    for (const { drive, path } of disksOf(script.split('\n'))) {
        const file = isPacked(path) && files.find((file) => file.path === path);
        if (file) disks.push({ drive, data: (await unpack(path, file.data)).data });
    }
    if (disks.length === 0) return files;

    const changes = storeDisks(script, files.map(({ path }) => path), disks);
    const added = [...changes.files, { path: scriptFile, data: encode(changes.script) }];
    const obsolete = new Set([...changes.removed, ...added.map(({ path }) => path)]);
    return [...files.filter(({ path }) => !obsolete.has(path)), ...added];
}

// Computes which files have to be written and removed. 'paths' are the files of the machine.
export const storeDisks = (script: string, paths: string[], disks: ModifiedDisk[]) => replaceDisks(script, paths, disks, pattern,
    (drive) => drive.startsWith('hd') ? { suffix: '.hdf', command: 'attach' } : { suffix: '.adf', command: 'insert' });

//
// Settings
//

const romPattern = /^\s*(?:try\s*\{\s*)?mem\s+load\s+(?:rom|wom|ext)\s+(.+?)\s*\}?\s*(?:#.*)?$/i;

// The most the browser is able to provide for the Z3 RAM (in KB). The desktop app offers 256 MB.
export const maxZ3Ram = 128 * 1024;

// Reduces the memory of a machine, but only until it is closed. The stored script keeps the original size.
export function limitMemory(files: RVMFile[]): RVMFile[] {
    return files.map((file) => file.path !== scriptFile ? file : { ...file, data: encode(new TextDecoder().decode(file.data)
        .replace(/(\bset\s+(?:MEM\.)?Z3_RAM\s+)(\d+)/gi, (_, start, size) => start + Math.min(size, maxZ3Ram))) });
}

// Updates the settings in the script. 'roms' is only given if the ROMs have changed.
export function storeSettings(script: string, paths: string[], settings: string[], roms?: { rom?: Rom, ext?: Rom }): Changes {

    const lines = script.split('\n');

    updateSettings(lines, settings);

    // Attaching a disk connects the drive. Skip this line for as long as the drive is disconnected.
    for (const line of settings) {
        const drive = settingOf(line).match(/^hdcon(\d) CONNECT$/)?.[1];
        if (drive === undefined) continue;
        const connected = /\bCONNECT\s+true\b/i.test(line);
        for (const [i, text] of lines.entries()) {
            const command = text.replace(/^# /, '');
            if (command.match(pattern)?.[2] === `hd${drive}`) lines[i] = connected ? command : `# ${command}`;
        }
    }
    if (!roms) return { script: lines.join('\n'), files: [], removed: [] };

    // Replace all ROMs. The extension comes second, because installing a ROM removes it.
    const old = lines.flatMap((line) => line.match(romPattern)?.[1] ?? []);
    const first = lines.findIndex((line) => romPattern.test(line));
    const position = first < 0 ? configEnd(lines) : first;
    const kept = lines.filter((line) => !romPattern.test(line));
    const files: RVMFile[] = [];
    const added: string[] = [];
    for (const [kind, rom] of [['rom', roms.rom], ['ext', roms.ext]] as const) {
        if (!rom) continue;
        files.push({ path: romFile(rom.crc), data: rom.data });
        added.push(`try { mem load ${kind} crc=${rom.crc} }`);
    }
    kept.splice(position, 0, ...added);

    // Remove the files that are no longer needed
    const known = new Set(paths);
    const needed = new Set([...files.map(({ path }) => path), ...disksOf(kept).map(({ path }) => path)]);
    const removed = old.map(resolveRom)
        .filter((path) => path.startsWith('workspace/') && known.has(path) && !needed.has(path));

    return { script: kept.join('\n'), files, removed: [...new Set(removed)] };
}
