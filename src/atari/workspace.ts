// Writes modified settings back into the setup script of a machine

import { changedSettings, settingOf, updateSettings, type MediaFormat } from '../emulator/script';

// Matches lines such as 'cartridge attach "Combat.bin"'. The emulator takes the title of an unknown game from the name.
export const mediaFormat: MediaFormat = {
    pattern: /^(\s*(?:try\s*\{\s*)?)(cartridge)\s+(attach|testcart)\b\s*(.*?)(\s*\}?\s*)$/, command: () => 'attach', keepsNames: true
};

// The settings of a machine, and the positions of the switches that are not buttons
export type Setup = { config: string, switches: number[] };

const switchNames = ['COLOR', 'DIFF_A', 'DIFF_B'];

// Matches lines such as 'try { switch DIFF_A 1 }'
const switchPattern = /^\s*(?:try\s*\{\s*)?switch\s+(\w+)\s/i;

// Settings the emulator changes on its own to match the game
const automatic: Record<string, string> = {
    'tia REVISION': 'tia AUTO_DETECT', 'port1 DEVICE': 'port1 AUTO_DETECT', 'port2 DEVICE': 'port2 AUTO_DETECT'
};

const lineOf = (config: string, setting: string) => config.split('\n').find((line) => settingOf(line) === setting);

// Removes the settings that have been changed by the emulator
const removeAutomatic = (config: string) => config.split('\n').filter((line) => {
    const detection = automatic[settingOf(line)];
    return !detection || !/\bAUTO_DETECT\s+true\b/i.test(lineOf(config, detection) ?? '');
}).join('\n');

// Returns the lines that differ
export function changedSetup(before: Setup, after: Setup) {

    const lines = changedSettings(removeAutomatic(before.config), removeAutomatic(after.config));

    // If the automatic detection has been turned on, an old setting must not be left in the script
    for (const [setting, detection] of Object.entries(automatic)) {
        if (lines.some((line) => settingOf(line) === detection) && !lines.some((line) => settingOf(line) === setting)) {
            lines.unshift(lineOf(after.config, setting)!);
        }
    }
    return { settings: lines, switches: after.switches.flatMap((value, i) => value === before.switches[i] ? [] : [`switch ${switchNames[i]} ${value}`]) };
}

// Updates the script
export function storeSetup(script: string, { settings, switches }: ReturnType<typeof changedSetup>) {

    const lines = script.split('\n');
    updateSettings(lines, settings);
    for (const line of switches) {
        const name = line.split(' ')[1];
        const last = lines.findLastIndex((text) => text.match(switchPattern)?.[1].toUpperCase() === name);
        if (last >= 0) lines[last] = line;
        else {
            if (lines.at(-1) === '') lines.pop();
            lines.push(line, '');
        }
    }
    return lines.join('\n');
}

// Checks if a file is a cartridge
export const isCartridge = (name: string) => /\.(a26|bin)$/i.test(name);
