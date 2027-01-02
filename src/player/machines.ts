// The machines the player can run. Only the description is needed until the user starts one.

import { fetchBytes } from '../emulator/core';
import type { Machine } from '../hub/library.svelte';
import type { Platform } from '../hub/rvm';

// The part of the emulators that is used by the player
export type Emulator = {
    readonly loaded: boolean,
    readonly poweredOn: boolean,
    readonly paused: boolean,
    readonly ports: string[],
    mouseCaptured: boolean,
    error: string,

    open: (canvas: HTMLCanvasElement, machine: Machine) => void,
    close: () => void,
    resize: (width: number, height: number) => void,
    run: () => Promise<void>,
    pause: () => Promise<void>,
    hardReset: () => Promise<void>,
    releaseKeys: () => void,
    captureMouse: () => void,
    mouseButton: (button: number, down: boolean) => void,
    moveMouse: (dx: number, dy: number) => void
};

// An emulator, and what it does with the keys. Returns true if the key is used by the machine.
export type Running = { emulator: Emulator, key: (e: KeyboardEvent, down: boolean) => boolean };

const creators: Record<Platform, () => Promise<Running>> = {
    AMIGA: async () => {
        const emulator = new (await import('../amiga/amiga.svelte')).Amiga();
        return { emulator, key: (e, down) => !!emulator.key(e.code, down) };
    },
    C64: async () => {
        const emulator = new (await import('../c64/c64.svelte')).C64();
        return { emulator, key: (e, down) => !!emulator.key(e, down) };
    },
    ATARI2600: async () => {
        const emulator = new (await import('../atari/atari.svelte')).Atari();
        return { emulator, key: (e, down) => !!emulator.key(e, down) };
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
