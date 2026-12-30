// The keys of the virtual keyboard (see C64KeyModel.cpp). The numbers are explained in keys.ts.

import type { Icon } from '../../sulfur/icons';

// The labels depend on the qualifiers
type Labels = { shift?: string, commodore?: string, control?: string, lowercase?: string, shiftLowercase?: string, commodoreLowercase?: string };

// Position and width are measured in keys
export type Key = { nr: number, label: string, x: number, y: number, width: number, labels: Labels };

export type Modifiers = { shift: boolean, commodore: boolean, control: boolean, lowercase: boolean };

const key = (nr: number, label: string, x: number, y: number, width = 1, labels: Labels = {}): Key => ({ nr, label, x, y, width, labels });

const letter = (nr: number, label: string, x: number, y: number, shift: string, commodore: string) =>
    key(nr, label, x, y, 1, { shift, commodore, lowercase: label.toLowerCase(), shiftLowercase: label });

const allKeys = [
    key(0, '\u2190', 0.5, 0),
    key(1, '1', 1.5, 0, 1, { shift: '!', commodore: 'ORG', control: 'BLK' }),
    key(2, '2', 2.5, 0, 1, { shift: '"', commodore: 'BRN', control: 'WHT' }),
    key(3, '3', 3.5, 0, 1, { shift: '#', commodore: 'PNK', control: 'RED' }),
    key(4, '4', 4.5, 0, 1, { shift: '$', commodore: 'DARK\nGRY', control: 'CYN' }),
    key(5, '5', 5.5, 0, 1, { shift: '%', commodore: 'GRY', control: 'PUR' }),
    key(6, '6', 6.5, 0, 1, { shift: '&', commodore: 'LIGHT\nGRN', control: 'GRN' }),
    key(7, '7', 7.5, 0, 1, { shift: '\'', commodore: 'LIGHT\nBLU', control: 'BLU' }),
    key(8, '8', 8.5, 0, 1, { shift: '(', commodore: 'LIGHT\nGRY', control: 'YEL' }),
    key(9, '9', 9.5, 0, 1, { shift: ')', commodore: ')', control: 'RVS\nON' }),
    key(10, '0', 10.5, 0, 1, { control: 'RVS\nOFF' }),
    key(11, '+', 11.5, 0, 1, { shift: '\u253C', commodore: '\u2592' }),
    key(12, '-', 12.5, 0, 1, { shift: '\u2502', commodore: '\uE0DC' }),
    key(13, '\u00A3', 13.5, 0, 1, { shift: '\u25E4', shiftLowercase: '\uE1E9', commodore: '\uE0A8' }),
    key(14, 'HOME', 14.5, 0, 1, { shift: 'CLR' }),
    key(15, 'DEL', 15.5, 0, 1, { shift: 'INST' }),
    key(16, 'F1', 17.5, 0, 2, { shift: 'F2' }),

    key(17, 'CTRL', 0.5, 1, 1.5),
    letter(18, 'Q', 2, 1, '\u2022', '\u251C'),
    letter(19, 'W', 3, 1, '\u25CB', '\u2524'),
    letter(20, 'E', 4, 1, '\uE0C5', '\u2534'),
    letter(21, 'R', 5, 1, '\uE072', '\u252C'),
    letter(22, 'T', 6, 1, '\uE0D4', '\u2594'),
    letter(23, 'Y', 7, 1, '\uE0D9', '\uE0B7'),
    letter(24, 'U', 8, 1, '\u256D', '\uE0B8'),
    letter(25, 'I', 9, 1, '\u256E', '\u2584'),
    letter(26, 'O', 10, 1, '\uE0CF', '\u2583'),
    letter(27, 'P', 11, 1, '\uE0D0', '\u2582'),
    key(28, '@', 12, 1, 1, { shift: '\uE0BA', shiftLowercase: '\uE1FA', commodore: '\u2581' }),
    key(29, '*', 13, 1, 1, { shift: '\u2500', commodore: '\u25E5', commodoreLowercase: '\uE17F' }),
    key(30, '\u2191', 14, 1, 1, { shift: '\u03C0', commodore: '\u03C0', lowercase: '\uE1DE' }),
    key(31, 'RESTORE', 15, 1, 1.5),
    key(32, 'F3', 17.5, 1, 2, { shift: 'F4' }),

    key(33, 'RUN\nSTOP', 0, 2),
    key(34, 'SHIFT\nLOCK', 1, 2),
    letter(35, 'A', 2, 2, '\u2660', '\u250C'),
    letter(36, 'S', 3, 2, '\u2665', '\u2510'),
    letter(37, 'D', 4, 2, '\uE064', '\u2597'),
    letter(38, 'F', 5, 2, '\uE0C6', '\u2596'),
    letter(39, 'G', 6, 2, '\uE0C7', '\u258E'),
    letter(40, 'H', 7, 2, '\uE0C8', '\u258E'),
    letter(41, 'J', 8, 2, '\u2570', '\u258D'),
    letter(42, 'K', 9, 2, '\u256F', '\u258C'),
    letter(43, 'L', 10, 2, '\uE0CC', '\uE0B6'),
    key(44, ':', 11, 2, 1, { shift: '[', commodore: '[' }),
    key(45, ';', 12, 2, 1, { shift: ']', commodore: ']' }),
    key(46, '=', 13, 2),
    key(47, 'RETURN', 14, 2, 2),
    key(48, 'F5', 17.5, 2, 2, { shift: 'F6' }),

    key(49, 'C=', 0, 3),
    key(50, 'SHIFT', 1, 3, 1.5),
    letter(51, 'Z', 2.5, 3, '\u2666', '\u2514'),
    letter(52, 'X', 3.5, 3, '\u2663', '\u2518'),
    letter(53, 'C', 4.5, 3, '\u2500', '\u259D'),
    letter(54, 'V', 5.5, 3, '\u2573', '\u2598'),
    letter(55, 'B', 6.5, 3, '\u2502', '\u259A'),
    letter(56, 'N', 7.5, 3, '\u2571', '\uE0AA'),
    letter(57, 'M', 8.5, 3, '\u2572', '\uE0A7'),
    key(58, ',', 9.5, 3, 1, { shift: '<', commodore: '<' }),
    key(59, '.', 10.5, 3, 1, { shift: '>', commodore: '>' }),
    key(60, '/', 11.5, 3, 1, { shift: '?', commodore: '?' }),
    key(61, 'SHIFT', 12.5, 3, 1.5),
    key(62, '\u21E9', 14, 3, 1, { shift: '\u21E7' }),
    key(63, '\u21E8', 15, 3, 1, { shift: '\u21E6' }),
    key(64, 'F7', 17.5, 3, 2, { shift: 'F8' }),

    key(65, 'SPACE', 3, 4, 8.5)
];

const isFunctionKey = ({ x }: Key) => x > 17;

// On a narrow page, the function keys have a row of their own
export function keysOf(narrow: boolean): Key[] {
    if (!narrow) return allKeys;
    return allKeys.map((key) => isFunctionKey(key) ? { ...key, x: 4.125 * key.y, y: 0, width: 4.125 } : { ...key, y: key.y + 1 });
}

export function labelOf({ label, labels }: Key, { shift, commodore, control, lowercase }: Modifiers): string {

    // A perfect match
    if (lowercase && !control && shift !== commodore) {
        const match = shift ? labels.shiftLowercase : labels.commodoreLowercase;
        if (match) return match;
    }
    return commodore && labels.commodore || lowercase && labels.lowercase || shift && labels.shift || control && labels.control || label;
}

// Keys with a symbol instead of a label
export const symbols: Record<string, Icon | undefined> = {
    '\u2190': 'arrow-left', '\u2191': 'arrow-up', '\u21e7': 'arrow-up', '\u21e9': 'arrow-down', '\u21e6': 'arrow-left', '\u21e8': 'arrow-right'
};

// Graphics characters need the font of the C64
export const isGraphics = (label: string) => label.charCodeAt(0) > 0xff && label !== '\u03c0';

export const shiftLock = 34;
export const [control, commodore, leftShift, rightShift] = [17, 49, 50, 61];
export const isQualifier = (nr: number) => [control, commodore, leftShift, rightShift].includes(nr);
