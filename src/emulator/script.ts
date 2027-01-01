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

// Settings that belong to the browser are not a part of the machine. The logic analyzer is connected while its panel is open.
// The XRay mode is chosen when its panel is opened. Like breakpoints, the guards of the TIA registers are forgotten.
const isExcluded = (setting: string) => /^((host|server|rshell) |logicanalyzer CONNECT$|xray MODE$|tia REG_(LOCK|WATCH)$)/.test(setting);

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
// Media
//

export type Medium = { name: string, data: Uint8Array };

// A slot is a drive or a port, such as 'df0' or 'cartridge'. Without a file, the medium is removed. 'isNew' is set if the
// slot has contained another medium before. Otherwise, the contents have changed.
export type MediaChange = { slot: string, file?: Medium, isNew: boolean };

// How the media are described in the script. The groups of the pattern are the start of the line, the slot, the command,
// its argument, and the end of the line. If the names matter to the emulator, files are not named after the slot.
// 'unpack' is only given if the emulator can't read packed files.
export type MediaFormat = {
    pattern: RegExp, command: (slot: string) => string, keepsNames?: boolean, unpack?: (name: string, data: Uint8Array) => Promise<Medium>
};

// Finds the lines that insert a medium
export function findMedia(lines: string[], pattern: RegExp) {
    return lines.flatMap((text, line) => {
        const [, , slot, command, argument] = text.match(pattern) ?? [];
        return slot ? [{ line, slot, path: command === 'newdisk' ? '' : resolve(argument) }] : [];
    });
}

const suffixOf = (name: string) => name.match(/\.[^./]*$/)?.[0].toLowerCase() ?? '';

// Computes which files have to be written and removed to save the media. 'paths' are the files of the machine. The result
// also lists the files whose medium has been replaced by another one.
export function replaceMedia(script: string, paths: string[], changes: MediaChange[],
                             { pattern, command, keepsNames }: MediaFormat): Changes & { replaced: { slot: string, path: string }[] } {

    let lines = script.split('\n');
    const taken = new Set(paths);
    const files: RVMFile[] = [];
    const removed: string[] = [];
    const replaced: { slot: string, path: string }[] = [];

    for (const { slot, file, isNew } of changes) {

        // The write protection belongs to the old medium
        if (isNew) {
            const obsolete = new RegExp(`^\\s*(?:try\\s*\\{\\s*)?${slot}\\s+(?:protect|unprotect|eject|detach)\\b`);
            lines = lines.filter((line) => !obsolete.test(line));
        }

        const all = findMedia(lines, pattern);
        const current = all.findLast((medium) => medium.slot === slot);
        const inWorkspace = !!current && taken.has(current.path) && current.path.startsWith('workspace/');
        const shared = !!current && all.some((medium) => medium.path === current.path && medium.slot !== slot);
        if (isNew && inWorkspace) replaced.push({ slot, path: current.path });

        if (!file) {
            const obsolete = new Set(all.filter((medium) => medium.slot === slot).map(({ line }) => line));
            lines = lines.filter((_, line) => !obsolete.has(line));
            if (inWorkspace && !shared) removed.push(current.path);
            continue;
        }

        // Replace everything that has a meaning in a script
        const suffix = suffixOf(file.name);
        const base = keepsNames ? file.name.slice(0, file.name.length - suffix.length).replace(/[\\/"{}#]/g, '_').replace(/^\.+/, '') || slot : slot;
        const ending = keepsNames ? file.name.slice(file.name.length - suffix.length) : suffix;

        // Update the file, unless it has a different format or belongs to another slot, too
        if (inWorkspace && !shared && (keepsNames ? current.path === `workspace/${base}${ending}` : suffixOf(current.path) === suffix)) {
            files.push({ path: current.path, data: file.data });
            continue;
        }

        let name = base + ending;
        for (let nr = 2; taken.has('workspace/' + name); nr++) name = `${base}-${nr}${ending}`;
        taken.add('workspace/' + name);
        files.push({ path: 'workspace/' + name, data: file.data });

        const argument = /^[\w.-]+$/.test(name) ? name : `"${name}"`;
        if (current) {
            lines[current.line] = lines[current.line].replace(pattern, (_, start, _slot, _command, _name, end) => `${start}${slot} ${command(slot)} ${argument}${end}`);
            if (inWorkspace && !shared) removed.push(current.path);
        } else {
            if (lines.at(-1) === '') lines.pop();
            lines.push(`${slot} ${command(slot)} ${argument}`, '');
        }
    }

    // A file may have been removed from one slot and written for another one
    const written = new Set(files.map(({ path }) => path));
    return { script: lines.join('\n'), files, removed: removed.filter((path) => !written.has(path)), replaced };
}
