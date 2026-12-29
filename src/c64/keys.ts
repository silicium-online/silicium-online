// Assigns the keys of the browser to the keys of the C64 (see SiC64KeyboardController.cpp)

// The numbers of the keys (see C64Key.cpp)
export const c64Keys = {
    leftArrow: 0, pound: 13, home: 14, delete: 15, f1: 16, control: 17, upArrow: 30, restore: 31, f3: 32, runStop: 33,
    f5: 48, commodore: 49, leftShift: 50, cursorDown: 62, cursorRight: 63, f7: 64
};

const { leftArrow, pound, home, delete: del, f1, control, upArrow, restore, f3, runStop, f5, leftShift, cursorDown, cursorRight, f7 } = c64Keys;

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

// The actions of a joystick that is controlled by the cursor keys and the space bar
// (up, down, left, right, fire; see JoystickTypes.h)
export const joystickKeys: Record<string, { press: number, release: number }> = {
    ArrowUp: { press: 0, release: 8 },
    ArrowDown: { press: 1, release: 8 },
    ArrowLeft: { press: 2, release: 7 },
    ArrowRight: { press: 3, release: 7 },
    Space: { press: 4, release: 10 }
};

// The actions of the left, middle, and right mouse button. The mouse of the C64 has only two.
export const mouseButtons = [{ press: 5, release: 11 }, undefined, { press: 6, release: 12 }];
