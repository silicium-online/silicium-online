// Assigns the keys of the browser to the switches and controllers of the Atari 2600 (see Si2600Controller.cpp)

import type { StickActions } from '../emulator/touch-stick';

// The switches of the console (numbered as in PanelSwitch)
export const switches = { reset: 0, select: 1, color: 2, difficultyA: 3, difficultyB: 4 };

// These switches are pressed as long as the key is held down. The other ones change their position.
export const buttonKeys: Record<string, number> = { F1: switches.select, F2: switches.reset };
export const switchKeys: Record<string, number> = { F3: switches.color, F4: switches.difficultyA, F5: switches.difficultyB };

// The actions of a joystick (see GamePadAction)
export const stickActions: StickActions = {
    up: { press: 0, release: 6 },
    down: { press: 1, release: 6 },
    left: { press: 2, release: 5 },
    right: { press: 3, release: 5 },
    fire: { press: 4, release: 8 }
};
export const { fire } = stickActions;

// The keypads have four rows of three keys: 1 to 9, the asterisk, 0, and the number sign. The left one is operated
// by the keys at the same places of the keyboard, the right one by the number pad.
const keypad = (codes: string) => Object.fromEntries(codes.split(' ').map((code, nr) => [code, nr]));
export const keypadKeys: Record<string, number>[] = [
    keypad('Digit1 Digit2 Digit3 KeyQ KeyW KeyE KeyA KeyS KeyD KeyZ KeyX KeyC'),
    keypad('Numpad7 Numpad8 Numpad9 Numpad4 Numpad5 Numpad6 Numpad1 Numpad2 Numpad3 Numpad0 NumpadDecimal NumpadEnter')
];
