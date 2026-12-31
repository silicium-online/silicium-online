// Assigns the keys of the browser to the keys of the C64 (see SiC64KeyboardController.cpp)

import type { StickActions } from '../emulator/touch-stick';

// The numbers of the keys (see C64Key.cpp)
export const c64Keys = {
    leftArrow: 0, pound: 13, home: 14, delete: 15, f1: 16, control: 17, upArrow: 30, restore: 31, f3: 32, runStop: 33,
    f5: 48, commodore: 49, leftShift: 50, cursorDown: 62, cursorRight: 63, f7: 64
};

const { leftArrow, commodore, pound, home, delete: del, f1, control, upArrow, restore, f3, runStop, f5, leftShift, cursorDown, cursorRight, f7 } = c64Keys;

// The keys are assigned by their meaning, so a quotation mark is a quotation mark on all
// keyboards. The core knows the characters that are missing here (see pressCharacter()).
export const specialKeys: Record<string, number[]> = {
    F1: [f1], F2: [leftShift, f1], F3: [f3], F4: [leftShift, f3],
    F5: [f5], F6: [leftShift, f5], F7: [f7], F8: [leftShift, f7],
    ArrowLeft: [leftShift, cursorRight], ArrowRight: [cursorRight],
    ArrowUp: [leftShift, cursorDown], ArrowDown: [cursorDown],
    Tab: [control], Backspace: [del], Insert: [leftShift, del], Home: [home],
    Escape: [runStop], PageUp: [restore],
    'ü': [leftArrow], 'Ü': [leftArrow], '§': [pound], '£': [pound], '^': [upArrow]
};

// Alternatively, the keys are assigned by their position (see defaultC64KeyMap). The keys that are missing on today's
// keyboards are assigned as in other emulators.
const codes = (first: number, names: string) => Object.fromEntries(names.split(' ').map((code, i) => [code, [first + i]]));
export const positionalKeys: Record<string, readonly number[]> = {
    ...codes(leftArrow, 'Backquote Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal Insert Home Backspace'),
    ...codes(control, 'Tab KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Delete PageUp'),
    ...codes(35, 'KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote Backslash Enter'),
    ...codes(commodore, 'AltLeft ShiftLeft KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash ShiftRight ArrowDown ArrowRight'),
    ...codes(1, 'Numpad1 Numpad2 Numpad3 Numpad4 Numpad5 Numpad6 Numpad7 Numpad8 Numpad9 Numpad0 NumpadAdd NumpadSubtract'),
    ...Object.fromEntries(['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'ArrowUp', 'ArrowLeft'].map((code) => [code, specialKeys[code]])),
    Escape: [runStop], Space: [65], NumpadEnter: [47], NumpadDecimal: [59], NumpadDivide: [60], NumpadMultiply: [29],
    IntlBackslash: [leftArrow]              // European keyboards of Macs use this name for the key left of the 1
};

// The actions of a joystick (see JoystickTypes.h)
export const stickActions: StickActions = {
    up: { press: 0, release: 8 },
    down: { press: 1, release: 8 },
    left: { press: 2, release: 7 },
    right: { press: 3, release: 7 },
    fire: { press: 4, release: 10 }
};

// The actions of the left, middle, and right mouse button. The mouse of the C64 has only two.
export const mouseButtons = [{ press: 5, release: 11 }, undefined, { press: 6, release: 12 }];
