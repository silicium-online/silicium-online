// The choices for the control ports. They are part of the toolbar and the menus.

import type { Icon } from '../sulfur/icons';
import type { KeySet } from '../preferences.svelte';
import { keySetName } from './key-sets.svelte';
import { separator, type MenuItem } from '../sulfur/menu';

export type Device = 'none' | 'mouse' | 'keys' | 'keys2' | 'touch';

type Emulator = { ports: Device[], connect: (port: 0 | 1, device: Device) => void };

const devices: { device: Device, name?: string, icon: Icon }[] = [
    { device: 'none', name: 'None', icon: 'prohibit' },
    { device: 'mouse', name: 'Mouse', icon: 'mouse-simple' },
    { device: 'keys', icon: 'joystick' },
    { device: 'keys2', icon: 'joystick' },
    { device: 'touch', name: 'On-Screen Joystick', icon: 'hand-tap' }
];

export const portIcon = (emulator: Emulator, port: 0 | 1) => devices.find(({ device }) => device === emulator.ports[port])!.icon;

export const portItems = (emulator: Emulator, port: 0 | 1): MenuItem[] => devices.map(({ device, name, icon }) =>
    ({ text: name ?? keySetName(device as KeySet), icon, checked: emulator.ports[port] === device, action: () => emulator.connect(port, device) }));

export const portMenu = (emulator: Emulator) => ({ title: 'Ports', items: [
    { text: 'Control Port 1', enabled: false }, ...portItems(emulator, 0),
    separator,
    { text: 'Control Port 2', enabled: false }, ...portItems(emulator, 1)
] });
