// The machines the player can run. Only the description is needed until the user starts one.

import { fetchBytes } from '../emulator/core';
import type { RetroShell } from '../emulator/retro-shell.svelte';
import type { Medium } from '../emulator/script';
import type { Machine } from '../hub/library.svelte';
import type { Platform } from '../hub/rvm';

// The part of the emulators that is used by the player
export type Emulator = {
    readonly loaded: boolean,
    readonly starting: boolean,
    readonly poweredOn: boolean,
    readonly paused: boolean,
    readonly ports: string[],
    mouseCaptured: boolean,
    error: string,
    readonly shell: RetroShell,

    open: (canvas: HTMLCanvasElement, machine: Machine) => void,
    close: () => void,
    resize: (width: number, height: number) => void,
    run: () => Promise<void>,
    pause: () => Promise<void>,
    hardReset: () => Promise<void>,
    toggleShell: () => void,
    releaseKeys: () => void,
    captureMouse: () => void,
    mouseButton: (button: number, down: boolean) => void,
    moveMouse: (dx: number, dy: number) => void
};

// A drive or a port, and the media of the machine that fit
export type Slot = { name: string, inUse: boolean, media: Medium[], holds: (medium: Medium) => boolean, insert: (medium: Medium) => void };

export type Running = {
    emulator: Emulator,
    key: (e: KeyboardEvent, down: boolean) => boolean,      // Returns true if the key is used by the machine
    slots: () => Slot[]
};

const creators: Record<Platform, () => Promise<Running>> = {
    AMIGA: async () => {
        const emulator = new (await import('../amiga/amiga.svelte')).Amiga();
        return {
            emulator, key: (e, down) => !!emulator.key(e.code, down),
            slots: () => emulator.drives.flatMap(({ connected, hasDisk }, nr) => !connected ? [] : [{
                name: `Df${nr}`, inUse: hasDisk, media: emulator.media,
                holds: (disk) => emulator.holdsDisk(nr, disk), insert: (disk) => void emulator.insertDisk(nr, disk)
            }])
        };
    },
    C64: async () => {
        const [{ C64 }, { targetsOf }] = await Promise.all([import('../c64/c64.svelte'), import('../c64/workspace')]);
        const emulator = new C64();
        return {
            emulator, key: (e, down) => !!emulator.key(e, down),
            slots: () => ([
                ['Drive 8', 'drive8', emulator.drives[0].connected], ['Drive 9', 'drive9', emulator.drives[1].connected],
                ['Datasette', 'datasette', emulator.tape.connected], ['Expansion Port', 'expansion', true]
            ] as const).filter(([, , connected]) => connected).map(([name, slot]) => ({
                name, inUse: emulator.isInserted(slot), media: emulator.media.filter(({ name }) => targetsOf(name).includes(slot)),
                holds: (medium) => emulator.holds(slot, medium), insert: (medium) => void emulator.insert(slot, medium)
            }))
        };
    },
    ATARI2600: async () => {
        const [{ Atari }, { isCartridge }] = await Promise.all([import('../atari/atari.svelte'), import('../atari/workspace')]);
        const emulator = new Atari();
        return {
            emulator, key: (e, down) => !!emulator.key(e, down),
            slots: () => [{
                name: 'Cartridge', inUse: emulator.cartridge.inserted, media: emulator.media.filter(({ name }) => isCartridge(name)),
                holds: (medium) => emulator.holdsCartridge(medium), insert: (medium) => void emulator.attachCartridge(medium)
            }]
        };
    }
};

export const createEmulator = ({ manifest }: Machine) => creators[manifest.platform]();

// Finds a showcase
export async function findMachine(id: string): Promise<Machine> {
    const index: Pick<Machine, 'id' | 'manifest' | 'files'>[] = JSON.parse(new TextDecoder().decode(await fetchBytes('showcases/index.json')));
    const entry = index.find((machine) => machine.id === id);
    if (!entry) throw new Error(id ? `There is no program called "${id}".` : 'The address of the player does not contain a program.');
    return { ...entry, key: `#/showcase/${encodeURIComponent(id)}`, isShowcase: true };
}
