import type { StickActions } from '../emulator/touch-stick';
import type { PadButton } from '../preferences.svelte';

// Assigns the keys of the browser to the keys of the Amiga (as in vAmiga.net)
export const amigaKeys: Record<string, number> = {
    Escape: 0x45, F1: 0x50, F2: 0x51, F3: 0x52, F4: 0x53, F5: 0x54, F6: 0x55, F7: 0x56, F8: 0x57, F9: 0x58,
    F10: 0x59, F11: 0x66, F12: 0x67, Backquote: 0x00, Digit1: 0x01, Digit2: 0x02, Digit3: 0x03, Digit4: 0x04,
    Digit5: 0x05, Digit6: 0x06, Digit7: 0x07, Digit8: 0x08, Digit9: 0x09, Digit0: 0x0a, Minus: 0x0b,
    Equal: 0x0c, Backspace: 0x41, Tab: 0x42, KeyQ: 0x10, KeyW: 0x11, KeyE: 0x12, KeyR: 0x13, KeyT: 0x14,
    KeyY: 0x15, KeyU: 0x16, KeyI: 0x17, KeyO: 0x18, KeyP: 0x19, BracketLeft: 0x1a, BracketRight: 0x1b,
    Backslash: 0x0d, CapsLock: 0x62, KeyA: 0x20, KeyS: 0x21, KeyD: 0x22, KeyF: 0x23, KeyG: 0x24, KeyH: 0x25,
    KeyJ: 0x26, KeyK: 0x27, KeyL: 0x28, Semicolon: 0x29, Quote: 0x2a, Enter: 0x44, ShiftLeft: 0x60,
    KeyZ: 0x31, KeyX: 0x32, KeyC: 0x33, KeyV: 0x34, KeyB: 0x35, KeyN: 0x36, KeyM: 0x37, Comma: 0x38,
    Period: 0x39, Slash: 0x3a, ShiftRight: 0x61, ControlLeft: 0x63, AltLeft: 0x64, MetaLeft: 0x66,
    Space: 0x40, AltRight: 0x65, MetaRight: 0x67, ControlRight: 0x63, Delete: 0x46, End: 0x5f, PageDown: 0x45,
    ArrowUp: 0x4c, ArrowDown: 0x4d, ArrowRight: 0x4e, ArrowLeft: 0x4f, NumpadDivide: 0x5c,
    NumpadMultiply: 0x5d, NumpadSubtract: 0x4a, Numpad7: 0x3d, Numpad8: 0x3e, Numpad9: 0x3f, NumpadAdd: 0x5e,
    Numpad4: 0x2d, Numpad5: 0x2e, Numpad6: 0x2f, Numpad1: 0x1d, Numpad2: 0x1e, Numpad3: 0x1f,
    NumpadEnter: 0x43, Numpad0: 0x0f, NumpadDecimal: 0x3c,
};

// The actions of a joystick (see JoystickTypes.h)
export const stickActions: StickActions = {
    up: { press: 0, release: 11 },
    down: { press: 1, release: 11 },
    left: { press: 2, release: 10 },
    right: { press: 3, release: 10 },
    fire: { press: 4, release: 13 }
};

// The actions of the left, middle, and right mouse button
export const mouseButtons = [{ press: 7, release: 16 }, { press: 8, release: 17 }, { press: 9, release: 18 }];

// The additional buttons of a CD32 pad. The fire button is the red one.
export const padActions: Record<PadButton, { press: number, release: number }> = {
    blue: { press: 5, release: 14 }, green: { press: 19, release: 24 }, yellow: { press: 20, release: 25 },
    rewind: { press: 21, release: 26 }, forward: { press: 22, release: 27 }, play: { press: 23, release: 28 }
};
