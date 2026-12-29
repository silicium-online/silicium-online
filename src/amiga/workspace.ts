// Finds the disks in the setup script of a machine, and writes modified disks and settings back.
//
// Only the workspace changes. The files in the media folder are the originals of the user.

import { encode, type RVMFile } from '../hub/rvm';

export type ModifiedDisk = { drive: string, data: Uint8Array };         // The drive is called 'df0' or 'hd0'

type ScriptDisk = { line: number, drive: string, path: string };

// Matches lines such as 'df0 insert df0.adf' and 'try { hd0 attach hd0.hdf }'
const pattern = /^(\s*(?:try\s*\{\s*)?(?:df[0-3]\s+insert|hd[0-3]\s+attach)\s+)(.+?)(\s*\}?\s*)$/;

// Resolves the path of a disk, relative to the machine. Returns an empty string if it is located elsewhere.
function resolve(argument: string) {
    const path = argument.replaceAll('"', '').replace(/\\(.)/g, '$1');
    const parts = ['workspace'];
    for (const part of path.split('/')) {
        if (part === '..') parts.pop(); else if (part !== '.') parts.push(part);
    }
    return path.startsWith('/') ? '' : parts.join('/');
}

function disksOf(lines: string[]): ScriptDisk[] {
    return lines.flatMap((text, line) => {
        const match = text.match(pattern);
        return match ? [{ line, drive: match[1].match(/df\d|hd\d/)![0], path: resolve(match[2]) }] : [];
    });
}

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

// What has to be done to save something in a machine
export type Changes = { script: string, files: RVMFile[], removed: string[] };

// Computes which files have to be written and removed. 'paths' are the files of the machine.
export function storeDisks(script: string, paths: string[], disks: ModifiedDisk[]): Changes {

    const lines = script.split('\n');
    const taken = new Set(paths);
    const files: RVMFile[] = [];
    const removed: string[] = [];

    for (const { drive, data } of disks) {

        const all = disksOf(lines);
        const current = all.findLast((disk) => disk.drive === drive);
        const suffix = drive.startsWith('hd') ? '.hdf' : '.adf';

        const inWorkspace = !!current && taken.has(current.path) && current.path.startsWith('workspace/');
        const shared = !!current && all.some((disk) => disk.path === current.path && disk.drive !== drive);

        // Update the file, unless it is compressed or belongs to another drive, too
        if (inWorkspace && !shared && current.path.toLowerCase().endsWith(suffix)) {
            files.push({ path: current.path, data });
            continue;
        }

        let name = drive + suffix;
        for (let nr = 2; taken.has('workspace/' + name); nr++) name = `${drive}-${nr}${suffix}`;
        taken.add('workspace/' + name);
        files.push({ path: 'workspace/' + name, data });

        if (current) {
            lines[current.line] = lines[current.line].replace(pattern, (_, start, __, end) => start + name + end);
            if (inWorkspace && !shared) removed.push(current.path);
        } else {
            if (lines.at(-1) === '') lines.pop();
            lines.push(`${drive} ${suffix === '.hdf' ? 'attach' : 'insert'} ${name}`, '');
        }
    }

    return { script: lines.join('\n'), files, removed };
}

//
// Settings
//

// Matches lines such as 'mem set CHIP_RAM 512' and 'try { paula dc set SPEED 1 } # Drive speed'
const setPattern = /^\s*(?:try\s*\{\s*)?(\w+(?:\s+\w+)?)\s+set\s+([\w.]+)\s/i;
const initPattern = /^\s*(?:try\s*\{\s*)?\w+\s+(?:init|profile)\s/i;
const romPattern = /^\s*(?:try\s*\{\s*)?mem\s+load\s+(?:rom|wom|ext)\s+(.+?)\s*\}?\s*(?:#.*)?$/i;

// Identifies a setting. The section of the name is optional ('MEM.CHIP_RAM').
function settingOf(line: string) {
    const match = line.match(setPattern);
    return match ? `${match[1].toLowerCase().replace(/\s+/, ' ')} ${match[2].toUpperCase().replace(/^.*\./, '')}` : '';
}

// Settings that belong to the browser are not a part of the machine
const isExcluded = (setting: string) => /^(host|server|rshell) /.test(setting);

// The most the browser is able to provide for the Z3 RAM (in KB). The desktop app offers 256 MB.
export const maxZ3Ram = 128 * 1024;

// Reduces the memory of a machine, but only until it is closed. The stored script keeps the original size.
export function limitMemory(files: RVMFile[]): RVMFile[] {
    return files.map((file) => file.path !== scriptFile ? file : { ...file, data: encode(new TextDecoder().decode(file.data)
        .replace(/(\bset\s+(?:MEM\.)?Z3_RAM\s+)(\d+)/gi, (_, start, size) => start + Math.min(size, maxZ3Ram))) });
}

// Compares two configurations written by the emulator. Returns the lines that differ.
export function changedSettings(before: string, after: string) {
    const known = new Set(before.split('\n'));
    return after.split('\n').filter((line) => settingOf(line) && !known.has(line) && !isExcluded(settingOf(line)));
}

const romFile = (crc: string) => `roms/${crc.toLowerCase()}.rom`;

export type Rom = { crc: string, data: Uint8Array };

// Updates the settings in the script. 'roms' is only given if the ROMs have changed.
export function storeSettings(script: string, paths: string[], settings: string[], roms?: { rom?: Rom, ext?: Rom }): Changes {

    const lines = script.split('\n');

    // The position after the last line that configures the machine
    const configEnd = () => lines.findLastIndex((line) => setPattern.test(line) || initPattern.test(line)) + 1;

    for (const text of settings) {

        // Older versions of the emulators take a negative number for a flag, unless it is put in braces
        const line = text.replace(/(\bset\s+[\w.]+\s+)(-\d+)/i, '$1{$2}');
        const setting = settingOf(line);
        const last = lines.findLastIndex((text) => settingOf(text) === setting);

        // Update the line, unless the value is replaced later on
        if (last >= 0 && last > lines.findLastIndex((text) => initPattern.test(text))) {
            lines[last] = lines[last].includes('#') ? line : line.replace(/\s*#.*$/, '');
        } else {
            lines.splice(configEnd(), 0, line.replace(/\s*#.*$/, ''));
        }

        // Attaching a disk connects the drive. Skip this line for as long as the drive is disconnected.
        const drive = setting.match(/^hdcon(\d) CONNECT$/)?.[1];
        if (drive === undefined) continue;
        const connected = /\bCONNECT\s+true\b/i.test(line);
        for (const [i, text] of lines.entries()) {
            const command = text.replace(/^# /, '');
            if (command.match(pattern)?.[1].includes(`hd${drive}`)) lines[i] = connected ? command : `# ${command}`;
        }
    }
    if (!roms) return { script: lines.join('\n'), files: [], removed: [] };

    // Replace all ROMs. The extension comes second, because installing a ROM removes it.
    const old = lines.flatMap((line) => line.match(romPattern)?.[1] ?? []);
    const first = lines.findIndex((line) => romPattern.test(line));
    const position = first < 0 ? configEnd() : first;
    const kept = lines.filter((line) => !romPattern.test(line));
    const files: RVMFile[] = [];
    const added: string[] = [];
    for (const [kind, rom] of [['rom', roms.rom], ['ext', roms.ext]] as const) {
        if (!rom) continue;
        files.push({ path: `workspace/${romFile(rom.crc)}`, data: rom.data });
        added.push(`try { mem load ${kind} crc=${rom.crc} }`);
    }
    kept.splice(position, 0, ...added);

    // Remove the files that are no longer needed
    const known = new Set(paths);
    const needed = new Set([...files.map(({ path }) => path), ...disksOf(kept).map(({ path }) => path)]);
    const removed = old.map((argument) => resolve(argument.replace(/^crc=(\w+)$/i, (_, crc) => romFile(crc))))
        .filter((path) => path.startsWith('workspace/') && known.has(path) && !needed.has(path));

    return { script: kept.join('\n'), files, removed: [...new Set(removed)] };
}

export const scriptFile = 'workspace/config.retrosh';
