// Joysticks that are operated with the keyboard or a game pad. The user selects the keys in the settings of the hub (see DevicesPrefs.svelte).

import { preferences, type KeySet, type PadButton, type StickAction } from '../preferences.svelte';
import { gamepads } from './gamepads.svelte';
import type { Device } from './ports';

type Port = 0 | 1;

export const stickActions: { action: StickAction, name: string }[] = [
    { action: 'up', name: 'Up' }, { action: 'down', name: 'Down' }, { action: 'left', name: 'Left' }, { action: 'right', name: 'Right' },
    { action: 'fire', name: 'Fire' }
];

export const padButtons: { action: PadButton, name: string }[] = [
    { action: 'blue', name: 'Blue' }, { action: 'green', name: 'Green' }, { action: 'yellow', name: 'Yellow' },
    { action: 'rewind', name: 'Rewind' }, { action: 'forward', name: 'Forward' }, { action: 'play', name: 'Play' }
];

// Everything a key can be assigned to
export type KeyAction = StickAction | PadButton;
export const keyActions: { action: KeyAction, name: string }[] = [...stickActions, ...padButtons];
const isPadButton = (action: KeyAction): action is PadButton => padButtons.some((button) => button.action === action);

const opposites: Partial<Record<KeyAction, StickAction>> = { up: 'down', down: 'up', left: 'right', right: 'left' };

//
// Names
//

const names: Record<string, string> = {
    ArrowUp: '\u2191', ArrowDown: '\u2193', ArrowLeft: '\u2190', ArrowRight: '\u2192', NumpadEnter: 'Num Enter',
    ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', AltLeft: 'Left Alt', AltRight: 'Right Alt'
};

// Keys are identified by their position. Only some browsers know the labels.
let labels = $state.raw<ReadonlyMap<string, string>>();
type KeyboardLayout = { getLayoutMap?: () => Promise<ReadonlyMap<string, string>> };
(navigator as { keyboard?: KeyboardLayout }).keyboard?.getLayoutMap?.().then((map) => labels = map, () => { });

// In the other browsers, the most common difference is taken into account
const swapped: Record<string, string> = /^(de|cs|sk|hu|hr|sl)\b/.test(navigator.language) ? { KeyY: 'Z', KeyZ: 'Y' } : {};

export function keyName(code: string, label = ''): string {
    if (names[code]) return names[code];
    const text = labels?.get(code) || label || swapped[code];
    if (!text) return code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
    return text.toUpperCase().length === 1 ? text.toUpperCase() : text;         // There are letters without a capital one
}

// Named as in the desktop app. Only shows the keys of an ordinary joystick.
export const keySetName = (set: KeySet) =>
    `Keymap ${set === 'keys' ? 1 : 2} (${preferences.controls[set].slice(0, stickActions.length).map(({ code, label }) => keyName(code, label)).join(' ')})`;

//
// Recording
//

// Control and Command belong to the shortcuts of the browser. Caps Lock is no ordinary key on a Mac.
export const isUsable = ({ code, ctrlKey, metaKey }: KeyboardEvent) =>
    !!code && !ctrlKey && !metaKey && !/^(Escape|CapsLock|Control|Meta|Fn|Unidentified)/.test(code);

// Assigns a key. If it is already in use, both actions swap their keys. A button without a key has nothing to give in return.
// It can share the key with the other keymap, but not with the joystick of its own one. The name of this action is returned then.
export function assignKey(set: KeySet, nr: number, { code, key }: KeyboardEvent): string | undefined {

    const keys = [...preferences.controls[set]];
    const otherSet = set === 'keys' ? 'keys2' : 'keys';
    const otherKeys = [...preferences.controls[otherSet]];
    const previous = keys[nr];

    const own = keys.findIndex((item) => item.code === code);
    const other = otherKeys.findIndex((item) => item.code === code);
    if (own >= 0) {
        if (!previous.code && own < stickActions.length) return keyActions[own].name;
        keys[own] = previous;
    } else if (other >= 0 && previous.code && !otherKeys.some((item) => item.code === previous.code)) {
        otherKeys[other] = previous;
    }
    keys[nr] = { code, label: key.length === 1 ? key.trim() : '' };
    preferences.set('controls', { [set]: keys, [otherSet]: otherKeys });
}

// Only the additional buttons of a CD32 pad can do without a key
export function removeKey(set: KeySet, nr: number) {
    preferences.set('controls', { [set]: preferences.controls[set].with(nr, { code: '', label: '' }) });
}

//
// Joysticks
//

// Only the Amiga has CD32 pads. They have more buttons than a joystick.
export type CD32Pads = { isConnected: (port: Port) => boolean, trigger: (port: Port, button: PadButton, down: boolean) => void };

// Returns nothing if the device is no game pad
export const padIndex = (device: Device) => device.startsWith('pad') ? Number(device.slice(3)) : undefined;

export class Sticks {

    // The keys that are held down. The buttons of a game pad have names like 'pad0-fire'.
    private held = new Map<string, { port: Port, action: KeyAction }>();

    constructor(private onstick: (port: Port, action: StickAction, down: boolean) => void, private cd32?: CD32Pads) { }

    private trigger(port: Port, action: KeyAction, down: boolean) {
        if (isPadButton(action)) this.cd32?.trigger(port, action, down); else this.onstick(port, action, down);
    }

    // Returns false if the key doesn't belong to a connected joystick
    press(code: string, ports: Device[]): boolean {
        if (!code) return false;
        for (const port of [0, 1] as const) {
            const device = ports[port];
            if (device !== 'keys' && device !== 'keys2') continue;
            const nr = preferences.controls[device].findIndex((item) => item.code === code);
            if (nr < 0) continue;

            // Without a CD32 pad, the key has its usual function
            const { action } = keyActions[nr];
            if (isPadButton(action) && !this.cd32?.isConnected(port)) continue;
            this.hold(code, port, action);
            return true;
        }
        return false;
    }

    private hold(code: string, port: Port, action: KeyAction) {
        this.held.set(code, { port, action });
        this.trigger(port, action, true);
    }

    // Game pads don't send events, so this function is called once per screen refresh
    updatePads(ports: Device[], enabled: boolean) {

        const pressed = new Map<string, { port: Port, action: KeyAction }>();
        if (enabled) for (const port of [0, 1] as const) {
            const device = ports[port];
            const nr = padIndex(device);
            if (nr !== undefined) for (const action of gamepads.read(nr, this.cd32?.isConnected(port))) pressed.set(`${device}-${action}`, { port, action });
        }
        for (const code of [...this.held.keys()]) if (code.startsWith('pad') && !pressed.has(code)) this.release(code);
        for (const [code, { port, action }] of pressed) if (!this.held.has(code)) this.hold(code, port, action);
    }

    // Returns false if the key has not been pressed
    release(code: string): boolean {
        const key = this.held.get(code);
        if (!key) return false;
        this.held.delete(code);
        this.trigger(key.port, key.action, false);

        // The opposite direction may still be held down
        const opposite = opposites[key.action];
        if (opposite && this.isHeld(key.port, opposite)) this.trigger(key.port, opposite, true);
        return true;
    }

    releaseAll() {
        const keys = [...this.held.values()];
        this.held.clear();
        for (const { port, action } of keys) this.trigger(port, action, false);
    }

    // Forgets all keys. The emulator is gone.
    clear() { this.held.clear(); }

    isHeld(port: Port, action: StickAction) {
        return [...this.held.values()].some((key) => key.port === port && key.action === action);
    }
}
