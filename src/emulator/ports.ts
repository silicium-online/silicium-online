// The choices for the control ports. They are part of the toolbar and the menus.

import type { Icon } from '../sulfur/icons';
import { gamepads } from './gamepads.svelte';
import { keyHint } from './key-hint.svelte';
import { padIndex, stickActions, type KeyAction } from './key-sets.svelte';
import { offersTouchStick } from './touch-stick';
import { separator, type MenuItem } from '../sulfur/menu';

// Game pads are numbered by the browser
export type Device = 'none' | 'mouse' | 'keys' | 'keys2' | 'touch' | `pad${number}`;

type Emulator = {
    ports: Device[],
    connect: (port: 0 | 1, device: Device) => void,
    keyActions?: (port: 0 | 1) => KeyAction[]           // What the keys of a keymap can be used for. The default is a joystick.
};
type Entry = { device: Device, name: string, icon: Icon };

// A game pad that is gone remains in the list as long as it is selected
function devices(selected: Device): Entry[] {
    const pads = gamepads.list.map(({ index }): Device => `pad${index}`);
    if (padIndex(selected) !== undefined && !pads.includes(selected)) pads.push(selected);
    return [
        { device: 'none', name: 'None', icon: 'prohibit' },
        { device: 'mouse', name: 'Mouse', icon: 'mouse-simple' },
        { device: 'keys', name: 'Keymap 1', icon: 'joystick' },
        { device: 'keys2', name: 'Keymap 2', icon: 'joystick' },
        ...pads.map((device): Entry => ({ device, name: gamepads.nameOf(padIndex(device)!), icon: 'game-controller' })),
        ...offersTouchStick ? [{ device: 'touch', name: 'On-Screen Joystick', icon: 'hand-tap' } as const] : []
    ];
}

function select(emulator: Emulator, port: 0 | 1, device: Device) {
    emulator.connect(port, device);
    const actions = emulator.keyActions?.(port) ?? stickActions.map(({ action }) => action);
    if ((device === 'keys' || device === 'keys2') && actions.length > 0) keyHint.show({ set: device, actions }); else keyHint.clear();
}

export const portIcon = (emulator: Emulator, port: 0 | 1) => devices(emulator.ports[port]).find(({ device }) => device === emulator.ports[port])!.icon;

export const portItems = (emulator: Emulator, port: 0 | 1): MenuItem[] => devices(emulator.ports[port]).map(({ device, name, icon }) =>
    ({ text: name, icon, checked: emulator.ports[port] === device, action: () => select(emulator, port, device) }));

export const portMenu = (emulator: Emulator) => ({ title: 'Ports', items: [
    { text: 'Control Port 1', enabled: false }, ...portItems(emulator, 0),
    separator,
    { text: 'Control Port 2', enabled: false }, ...portItems(emulator, 1)
] });
