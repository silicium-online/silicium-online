// The game pads known to the browser. It doesn't report one before the user has pressed a button on it.

import type { KeyAction } from './key-sets.svelte';

export type Pad = { index: number, name: string, isStandard: boolean };

const threshold = 0.5;              // How far a stick has to be moved (as in the desktop app)

// The buttons in the standard layout, assigned as in the desktop app. The fire button is the red button of a CD32 pad.
const directions: Partial<Record<number, KeyAction>> = { 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const cd32Buttons: Partial<Record<number, KeyAction>> = { 0: 'fire', 1: 'blue', 2: 'green', 3: 'yellow', 4: 'rewind', 5: 'forward', 9: 'play' };

// Browsers add technical details to the name, such as the vendor
const cleanName = (id: string) => id
    .replace(/\s*\([^()]*(STANDARD GAMEPAD|Vendor:)[^()]*\)/i, '')
    .replace(/^[0-9a-f]{1,4}-[0-9a-f]{1,4}-/i, '')
    .replace(/ (Extended )?Gamepad$/, '')
    .trim() || 'Game Pad';

// Some browsers refuse to return the pads if the page is embedded
function connected(): Gamepad[] {
    try { return [...navigator.getGamepads?.() ?? []].filter((pad) => pad?.connected) as Gamepad[]; } catch { return []; }
}

class Gamepads {

    list = $state.raw<Pad[]>([]);
    private names = new Map<number, string>();          // Includes the pads that are gone

    constructor() {
        const update = () => this.update();
        addEventListener('gamepadconnected', update);
        addEventListener('gamepaddisconnected', update);
        update();
    }

    private update() {
        const names: string[] = [];
        this.list = connected().map(({ index, id, mapping }) => {

            // Two pads of the same kind
            const plainName = cleanName(id);
            let name = plainName;
            for (let i = 2; names.includes(name); i++) name = `${plainName} ${i}`;
            names.push(name);
            this.names.set(index, name);
            return { index, name, isStandard: mapping === 'standard' };
        });
    }

    // A pad may come back, e.g., after it has been switched off to save power
    nameOf(index: number) {
        const pad = this.list.find((pad) => pad.index === index);
        return pad?.name ?? `${this.names.get(index) ?? 'Game Pad'} (disconnected)`;
    }

    // Returns what the user does with a pad at the moment. The stick and the direction pad steer, all other buttons fire. On a
    // CD32 pad, each button has its own function.
    read(index: number, isCD32 = false): Set<KeyAction> {

        const result = new Set<KeyAction>();
        const pad = connected().find((pad) => pad.index === index);
        if (!pad) return result;

        const { axes, buttons } = pad;
        const isStandard = pad.mapping === 'standard';
        if (axes[0] < -threshold) result.add('left');
        if (axes[0] > threshold) result.add('right');
        if (axes[1] < -threshold) result.add('up');
        if (axes[1] > threshold) result.add('down');

        buttons.forEach(({ pressed }, nr) => {
            if (!pressed) return;
            const action = (isStandard ? directions[nr] : undefined) ?? (isCD32 ? cd32Buttons[nr] : undefined);
            if (action) result.add(action);
            else if (isCD32) return;
            else if (!isStandard || nr < 16) result.add('fire');            // Number 16 belongs to the operating system
        });

        // Chrome reports the direction pad of an unknown model as an axis with eight positions, starting at the top.
        // It has a larger value if it is released.
        const position = isStandard ? NaN : (axes[9] + 1) * 3.5;
        const direction = Math.round(position);
        if (Math.abs(position - direction) < 0.1 && direction >= 0 && direction <= 7) {
            if ([7, 0, 1].includes(direction)) result.add('up');
            if ([1, 2, 3].includes(direction)) result.add('right');
            if ([3, 4, 5].includes(direction)) result.add('down');
            if ([5, 6, 7].includes(direction)) result.add('left');
        }
        return result;
    }
}

export const gamepads = new Gamepads();
