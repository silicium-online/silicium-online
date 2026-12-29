// The keys of the virtual keyboard (see AmigaKeyModel.cpp). There are two keyboards, each with an American (ANSI) and
// an international (ISO) layout.

import type { Icon } from '../../sulfur/icons';

// The corner that is cut out of the Return key, which has the shape of an L
export type Notch = { width: number, height: number, atBottom: boolean };

export type Key = { code: number, label: string, x: number, y: number, width: number, height: number, notch?: Notch };

// Key code, label, position, and size (36 x 36 if omitted)
type Entry = [code: number, label: string, x: number, y: number, width?: number, height?: number];

const a500: Entry[] = [
    [0x45, 'Esc', 20, 20], [0x50, 'F1', 74, 20, 45], [0x51, 'F2', 119, 20, 45], [0x52, 'F3', 164, 20, 45], [0x53, 'F4', 209, 20, 45],
    [0x54, 'F5', 254, 20, 45], [0x55, 'F6', 317, 20, 45], [0x56, 'F7', 362, 20, 45], [0x57, 'F8', 407, 20, 45],
    [0x58, 'F9', 452, 20, 45], [0x59, 'F10', 497, 20, 45],
    [0x00, '`', 20, 70, 54], [0x01, '1', 74, 70], [0x02, '2', 110, 70], [0x03, '3', 146, 70], [0x04, '4', 182, 70],
    [0x05, '5', 218, 70], [0x06, '6', 254, 70], [0x07, '7', 290, 70], [0x08, '8', 326, 70], [0x09, '9', 362, 70], [0x0a, '0', 398, 70],
    [0x0b, '-', 434, 70], [0x0c, '=', 470, 70], [0x0d, '\\', 506, 70], [0x41, 'Backspace', 542, 70], [0x46, 'Del', 596, 70, 54],
    [0x5f, 'Help', 650, 70, 54], [0x5a, '(', 722, 70], [0x5b, ')', 757, 70], [0x5c, '/', 792, 70], [0x5d, '*', 827, 70],
    [0x42, 'Tab', 20, 106, 72], [0x10, 'Q', 92, 106], [0x11, 'W', 128, 106], [0x12, 'E', 164, 106], [0x13, 'R', 200, 106],
    [0x14, 'T', 236, 106], [0x15, 'Y', 272, 106], [0x16, 'U', 308, 106], [0x17, 'I', 344, 106], [0x18, 'O', 380, 106],
    [0x19, 'P', 416, 106], [0x1a, '[', 452, 106], [0x1b, ']', 488, 106], [0x3d, '7', 722, 106], [0x3e, '8', 757, 106],
    [0x3f, '9', 792, 106], [0x4a, '-', 827, 106],
    [0x63, 'Ctrl', 20, 142, 45], [0x62, 'Caps\nLock', 65, 142], [0x20, 'A', 101, 142], [0x21, 'S', 137, 142], [0x22, 'D', 173, 142],
    [0x23, 'F', 209, 142], [0x24, 'G', 245, 142], [0x25, 'H', 281, 142], [0x26, 'J', 317, 142], [0x27, 'K', 353, 142],
    [0x28, 'L', 389, 142], [0x29, ';', 425, 142], [0x2a, '\'', 461, 142], [0x4c, 'Up', 632, 142], [0x2d, '4', 722, 142],
    [0x2e, '5', 757, 142], [0x2f, '6', 792, 142], [0x5e, '+', 827, 142],
    [0x60, 'Shift', 20, 178, 99], [0x31, 'Z', 119, 178], [0x32, 'X', 155, 178], [0x33, 'C', 191, 178], [0x34, 'V', 227, 178],
    [0x35, 'B', 263, 178], [0x36, 'N', 299, 178], [0x37, 'M', 335, 178], [0x38, ',', 371, 178], [0x39, '.', 407, 178],
    [0x3a, '/', 443, 178], [0x61, 'Shift', 479, 178, 99], [0x4f, 'Left', 596, 178], [0x4d, 'Down', 632, 178],
    [0x4e, 'Right', 668, 178], [0x1d, '1', 722, 178], [0x1e, '2', 757, 178], [0x1f, '3', 792, 178], [0x43, 'Enter', 827, 178, 36, 72],
    [0x64, 'Alt', 48, 214, 45], [0x66, 'Amiga', 93, 214, 45], [0x40, '', 137, 214, 324], [0x67, 'Amiga', 460, 214, 45],
    [0x65, 'Alt', 505, 214, 45], [0x0f, '0', 722, 214, 72], [0x3c, '.', 792, 214]
];

const a1000: Entry[] = [
    [0x45, 'Esc', 20, 20], [0x50, 'F1', 74, 20, 45], [0x51, 'F2', 119, 20, 45], [0x52, 'F3', 164, 20, 45], [0x53, 'F4', 209, 20, 45],
    [0x54, 'F5', 254, 20, 45], [0x55, 'F6', 317, 20, 45], [0x56, 'F7', 362, 20, 45], [0x57, 'F8', 407, 20, 45],
    [0x58, 'F9', 452, 20, 45], [0x59, 'F10', 497, 20, 45], [0x46, 'Del', 560, 20],
    [0x00, '`', 20, 56, 45], [0x01, '1', 65, 56], [0x02, '2', 101, 56], [0x03, '3', 137, 56], [0x04, '4', 173, 56],
    [0x05, '5', 209, 56], [0x06, '6', 245, 56], [0x07, '7', 281, 56], [0x08, '8', 317, 56], [0x09, '9', 353, 56], [0x0a, '0', 389, 56],
    [0x0b, '-', 425, 56], [0x0c, '=', 461, 56], [0x0d, '\\', 497, 56], [0x41, 'Backspace', 533, 56, 63], [0x3d, '7', 632, 56],
    [0x3e, '8', 667, 56], [0x3f, '9', 702, 56],
    [0x42, 'Tab', 20, 92, 63], [0x10, 'Q', 83, 92], [0x11, 'W', 119, 92], [0x12, 'E', 155, 92], [0x13, 'R', 191, 92],
    [0x14, 'T', 227, 92], [0x15, 'Y', 263, 92], [0x16, 'U', 299, 92], [0x17, 'I', 335, 92], [0x18, 'O', 371, 92], [0x19, 'P', 407, 92],
    [0x1a, '[', 443, 92], [0x1b, ']', 479, 92], [0x5f, 'Help', 560, 92], [0x2d, '4', 632, 92], [0x2e, '5', 667, 92],
    [0x2f, '6', 702, 92],
    [0x63, 'Ctrl', 20, 128], [0x62, 'Caps\nLock', 56, 128], [0x20, 'A', 92, 128], [0x21, 'S', 128, 128], [0x22, 'D', 164, 128],
    [0x23, 'F', 200, 128], [0x24, 'G', 236, 128], [0x25, 'H', 272, 128], [0x26, 'J', 308, 128], [0x27, 'K', 344, 128],
    [0x28, 'L', 380, 128], [0x29, ';', 416, 128], [0x2a, '\'', 452, 128], [0x4c, 'Up', 560, 128], [0x1d, '1', 632, 128],
    [0x1e, '2', 667, 128], [0x1f, '3', 702, 128],
    [0x60, 'Shift', 20, 164, 90], [0x31, 'Z', 110, 164], [0x32, 'X', 146, 164], [0x33, 'C', 182, 164], [0x34, 'V', 218, 164],
    [0x35, 'B', 254, 164], [0x36, 'N', 290, 164], [0x37, 'M', 326, 164], [0x38, ',', 362, 164], [0x39, '.', 398, 164],
    [0x3a, '/', 434, 164], [0x61, 'Shift', 470, 164, 72], [0x4f, 'Left', 542, 164], [0x4e, 'Right', 578, 164],
    [0x0f, '0', 632, 164, 72], [0x3c, '.', 702, 164],
    [0x64, 'Alt', 65, 200, 45], [0x66, 'Amiga', 110, 200, 45], [0x40, '', 155, 200, 270], [0x67, 'Amiga', 425, 200, 45],
    [0x65, 'Alt', 470, 200, 45], [0x4d, 'Down', 560, 200], [0x4a, '-', 632, 200], [0x43, 'Enter', 666, 200, 72]
];

const toKey = ([code, label, x, y, width = 36, height = 36]: Entry, notch?: Notch): Key => ({ code, label, x, y, width, height, notch });

// The numeric keypad starts here
const keypad = { a500: 722, a1000: 632 };

// Returns all keys of a keyboard. Return comes first, because its neighbors lie on top of the missing corner.
export function keysOf(model: 'a500' | 'a1000', iso: boolean, withKeypad: boolean): Key[] {

    let entries = model === 'a500' ? a500 : a1000;
    let enter = toKey(model === 'a500' ? [0x44, 'Return', 497, 106, 81, 72] : [0x44, 'Return', 488, 92, 72, 72], { width: 27, height: 36, atBottom: false });

    if (iso) {
        // The left Shift key makes room for another key
        const [, , x, y, width] = entries.find(([code]) => code === 0x60)!;
        entries = entries.filter(([code]) => code !== 0x60);
        entries.push([0x60, 'Shift', x, y, width! - 36], [0x30, '<', x + width! - 36, y]);

        if (model === 'a500') {
            enter = toKey([0x44, 'Return', 524, 106, 54, 72], { width: 9, height: 36, atBottom: true });
            entries.push([0x2b, '#', 497, 142]);
        }
    }
    const keys = [enter, ...entries.map((entry) => toKey(entry))];
    return withKeypad ? keys : keys.filter(({ x }) => x < keypad[model]);
}

// Keys with a symbol instead of a label
export const symbols: Record<string, Icon | undefined> = {
    Backspace: 'arrow-left', Up: 'arrow-up', Down: 'arrow-down', Left: 'arrow-left', Right: 'arrow-right',
    Shift: 'arrow-fat-up', Tab: 'arrow-line-right'
};

export const capsLock = 0x62;

// Shift, Ctrl, Alt, and the Amiga keys. They are used together with other keys.
export const isQualifier = (code: number) => code >= 0x60 && code <= 0x67 && code !== capsLock;
