// Finds settings and disks in the setup script of a machine and changes them. The script is a part of the workspace.

import type { RVMFile } from '../hub/rvm';

export const scriptFile = 'workspace/config.retrosh';

// What has to be done to save something in a machine
export type Changes = { script: string, files: RVMFile[], removed: string[] };

export type Rom = { crc: string, data: Uint8Array };
export const romFile = (crc: string) => `workspace/roms/${crc.toLowerCase()}.rom`;

// Resolves the path of a file, relative to the machine. Returns an empty string if it is located elsewhere.
export function resolve(argument: string) {
    const path = argument.replaceAll('"', '').replace(/\\(.)/g, '$1');
    const parts = ['workspace'];
    for (const part of path.split('/')) {
        if (part === '..') parts.pop(); else if (part !== '.') parts.push(part);
    }
    return path.startsWith('/') ? '' : parts.join('/');
}

// Resolves the argument of a command that loads a ROM, such as 'crc=6F9A4AD2'
export const resolveRom = (argument: string) => argument.match(/^crc=\w+$/i) ? romFile(argument.slice(4)) : resolve(argument);

// Matches lines such as 'mem set CHIP_RAM 512' and 'try { paula dc set SPEED 1 } # Drive speed'
const setPattern = /^\s*(?:try\s*\{\s*)?(\w+(?:\s+\w+)?)\s+set\s+([\w.]+)\s/i;
const initPattern = /^\s*(?:try\s*\{\s*)?\w+\s+(?:init|profile)\s/i;

// Identifies a setting. The section of the name is optional ('MEM.CHIP_RAM').
export function settingOf(line: string) {
    const match = line.match(setPattern);
    return match ? `${match[1].toLowerCase().replace(/\s+/, ' ')} ${match[2].toUpperCase().replace(/^.*\./, '')}` : '';
}

// Settings that belong to the browser are not a part of the machine
const isExcluded = (setting: string) => /^(host|server|rshell) /.test(setting);

// Compares two configurations written by the emulator. Returns the lines that differ.
export function changedSettings(before: string, after: string) {
    const known = new Set(before.split('\n'));
    return after.split('\n').filter((line) => settingOf(line) && !known.has(line) && !isExcluded(settingOf(line)));
}

// The position after the last line that configures the machine
export const configEnd = (lines: string[]) => lines.findLastIndex((line) => setPattern.test(line) || initPattern.test(line)) + 1;

// Writes settings into the lines of a script
export function updateSettings(lines: string[], settings: string[]) {

    for (const text of settings) {

        // Older versions of the emulators take a negative number for a flag, unless it is put in braces
        const line = text.replace(/(\bset\s+[\w.]+\s+)(-\d+)/i, '$1{$2}');
        const setting = settingOf(line);
        const last = lines.findLastIndex((text) => settingOf(text) === setting);

        // Update the line, unless the value is replaced later on
        if (last >= 0 && last > lines.findLastIndex((text) => initPattern.test(text))) {
            lines[last] = lines[last].includes('#') ? line : line.replace(/\s*#.*$/, '');
        } else {
            lines.splice(configEnd(lines), 0, line.replace(/\s*#.*$/, ''));
        }
    }
}

//
// Disks
//

export type ModifiedDisk = { drive: string, data: Uint8Array };         // The drive is called 'df0' or 'drive8'

type ScriptDisk = { line: number, drive: string, path: string };

// Finds the lines that insert a disk. The groups of the pattern are the start of the line, the drive, the command,
// its argument, and the end of the line.
export function findDisks(lines: string[], pattern: RegExp): ScriptDisk[] {
    return lines.flatMap((text, line) => {
        const [, , drive, command, argument] = text.match(pattern) ?? [];
        return drive ? [{ line, drive, path: command === 'newdisk' ? '' : resolve(argument) }] : [];
    });
}

// Computes which files have to be written and removed to save the disks. 'paths' are the files of the machine.
export function replaceDisks(script: string, paths: string[], disks: ModifiedDisk[], pattern: RegExp,
                             format: (drive: string) => { suffix: string, command: string }): Changes {

    const lines = script.split('\n');
    const taken = new Set(paths);
    const files: RVMFile[] = [];
    const removed: string[] = [];

    for (const { drive, data } of disks) {

        const all = findDisks(lines, pattern);
        const current = all.findLast((disk) => disk.drive === drive);
        const { suffix, command } = format(drive);

        const inWorkspace = !!current && taken.has(current.path) && current.path.startsWith('workspace/');
        const shared = !!current && all.some((disk) => disk.path === current.path && disk.drive !== drive);

        // Update the file, unless it has a different format or belongs to another drive, too
        if (inWorkspace && !shared && current.path.toLowerCase().endsWith(suffix)) {
            files.push({ path: current.path, data });
            continue;
        }

        let name = drive + suffix;
        for (let nr = 2; taken.has('workspace/' + name); nr++) name = `${drive}-${nr}${suffix}`;
        taken.add('workspace/' + name);
        files.push({ path: 'workspace/' + name, data });

        if (current) {
            lines[current.line] = lines[current.line].replace(pattern, (_, start, _drive, _command, _name, end) => `${start}${drive} ${command} ${name}${end}`);
            if (inWorkspace && !shared) removed.push(current.path);
        } else {
            if (lines.at(-1) === '') lines.pop();
            lines.push(`${drive} ${command} ${name}`, '');
        }
    }

    return { script: lines.join('\n'), files, removed };
}
