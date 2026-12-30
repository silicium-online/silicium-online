// The machine that is open. It stays open while the user visits the hub, so there are two questions:
// which view is shown (see router.svelte.ts), and which machine is running.

import { router } from './router.svelte';
import { tabs, type State } from './tabs.svelte';
import { library, type Machine } from './hub/library.svelte';
import type { Platform, Snapshot } from './hub/rvm';

type Opened = {
    id: number,                         // Differs each time a machine is opened
    path: string,                       // The address that leads to the running machine
    platform: Platform,
    machine?: Machine,                  // Missing if an empty computer has been opened
    snapshot?: Snapshot                 // Restored when the machine starts
};

// The part of the emulator windows that is needed here
export type Emulator = {

    readonly state: State,

    // Saves the changes and pauses the machine. Returns a picture of the screen, or nothing if the machine has to be closed.
    suspend: () => Promise<string | undefined>,
    resume: () => void,

    // Saves the changes. Returns false if this takes longer, or if the user has to answer a question. Calls 'proceed' in this case.
    mayClose: (proceed: () => void) => boolean
};

const emptyComputers: Record<string, Platform> = { amiga: 'AMIGA', c64: 'C64', atari: 'ATARI2600' };

const partsOf = (path: string) => {
    try { return path.replace(/^#?\/?/, '').split('/').map(decodeURIComponent); } catch { return ['']; }
};
export const isHub = (path: string) => !['machine', 'showcase', ...Object.keys(emptyComputers)].includes(partsOf(path)[0]);
const keyOf = (parts: string[]) => '#/' + parts.map(encodeURIComponent).join('/');

// A machine can only be open in one tab. Otherwise, two tabs could save it at the same time. Showcases are never
// saved, but follow the same rule.
const lockOf = (machine?: Machine) => machine && navigator.locks ? machine.key : undefined;

class Running {

    opened = $state.raw<Opened>();
    picture = $state('');               // The screen of the machine at the moment the user has left it
    emulator = $state.raw<Emulator>();               // Set by the window of the emulator

    readonly showsHub = $derived(isHub(router.path));
    readonly isVisible = $derived(!!this.opened && !this.showsHub);

    private busy = false;
    private count = 0;
    private unlock?: () => void;
    private selection = '';             // Selected in the hub as soon as the emulator has made way for it

    constructor() {

        $effect.root(() => {
            $effect(() => {
                const key = this.opened?.machine?.key;
                tabs.announce(key ? { key, state: this.emulator?.state ?? 'off' } : undefined);
            });
        });
        library.ready.then(async () => {
            if (!isHub(router.path)) await this.enter(router.path);
            router.guard = (target) => this.change(target);
            router.follow();
        });
    }

    // Checks if this is the running machine
    is(machine: Machine | undefined) { return !!machine && machine.key === this.opened?.machine?.key; }

    // The state of a machine that is open in this tab or in another one
    stateOf(machine: Machine): { state: State, isHere: boolean } | undefined {
        if (this.is(machine)) return { state: this.emulator?.state ?? 'off', isHere: true };
        const state = tabs.stateOf(machine.key);
        return state && { state, isHere: false };
    }

    // Restores a snapshot, even if the machine is running and has been started with the same one
    restore(target: string) {
        if (this.opened?.machine) this.opened = { ...this.opened, path: '' };
        if (target === router.path) void this.change(target); else router.open(target);
    }

    // Selects a machine or a snapshot in the sidebar. The hub shows it, unless it is the machine on the screen.
    select(key: string) {
        if (!this.isVisible) { library.selected = key; return; }
        if (key === this.opened?.machine?.key) return;
        this.selection = key;
        router.open('#/');
    }

    // The item that is highlighted in the sidebar
    readonly selected = $derived(this.isVisible ? this.opened?.machine?.key ?? '' : library.selected);

    // Closes the machine without saving anything
    private discard() {
        this.opened = undefined;
        this.picture = '';
        this.unlock?.();
        this.unlock = undefined;
    }

    async remove(machine: Machine) {
        if (this.is(machine)) {
            this.discard();
            if (!this.showsHub) router.commit('#/');
        } else if (await this.isTaken(machine)) return;
        await library.remove(machine);
    }

    // Called when the address has changed
    private async change(target: string) {

        if (this.busy) return;                  // Continued below
        this.busy = true;
        try { await this.go(target); } catch (e) { library.error = (e as Error).message; router.stay(); }
        this.busy = false;
        if (location.hash !== target) router.follow();
    }

    private async go(target: string) {

        const { opened, emulator, selection } = this;
        this.selection = '';
        if (isHub(target)) {
            if (this.showsHub) return router.commit(target);
            const picture = opened?.machine && await emulator?.suspend();
            if (!picture) return this.close(() => this.leave(target, selection));
            this.picture = picture;
            library.selected = selection || opened!.machine!.key;
            this.opened = { ...opened!, path: opened!.path || opened!.machine!.key };
            return router.commit(target);
        }

        // Return to the running machine
        if (opened && (target === opened.path || opened.path && target === opened.machine?.key)) {
            this.opened = { ...opened, path: target };
            router.commit(target);
            return emulator?.resume();
        }

        // Don't close the running machine if the other one can't be opened
        const next = this.find(target);
        if (!next || !this.is(next.machine) && await this.isTaken(next.machine)) return router.stay();
        if (!opened) return this.enter(target);
        this.close(() => void this.enter(target));
    }

    private close(proceed: () => void) {
        if (!this.opened || !this.emulator || this.emulator.mayClose(proceed)) proceed();
    }

    private leave(target: string, selection: string) {
        this.discard();
        if (selection) library.selected = selection;
        router.commit(target);
    }

    // Opens a machine. The previous one has already been saved.
    private async enter(target: string) {

        this.discard();
        const next = this.find(target);
        if (!next || !await this.lock(next.machine)) return router.commit('#/');
        this.opened = { ...next, id: ++this.count, path: target };
        if (next.machine) library.selected = target;
        router.commit(target);
    }

    // Finds the machine that belongs to an address, and reports an error if there is none
    private find(target: string): Omit<Opened, 'id' | 'path'> | undefined {

        const parts = partsOf(target);
        const platform = emptyComputers[parts[0]];
        if (platform) return { platform };
        const machine = library.find(keyOf(parts.slice(0, 2)));
        const snapshot = machine && parts[2] ? library.findSnapshot(machine, keyOf(parts)) : undefined;
        if (machine && (snapshot || !parts[2])) return { platform: machine.manifest.platform, machine, snapshot };
        library.error = `This ${machine ? 'snapshot' : 'machine'} is not available in this browser.`;
    }

    //
    // Other tabs
    //

    private reportTaken(machine: Machine) {
        library.error = `${machine.manifest.name} is already open in another browser tab.`;
    }

    private async isTaken(machine?: Machine) {
        const name = lockOf(machine);
        const taken = !!name && !!(await navigator.locks.query()).held?.some((lock) => lock.name === name);
        if (taken) this.reportTaken(machine!);
        return taken;
    }

    // Reserves a machine for this tab. The browser releases it when the tab is closed.
    private async lock(machine?: Machine) {

        const name = lockOf(machine);
        if (!name) return true;

        // Wait a moment, because the page may just have been loaded again
        const locked = await new Promise<boolean>((resolve) => {
            navigator.locks.request(name, { signal: AbortSignal.timeout(1000) }, () => {
                resolve(true);
                return new Promise<void>((release) => this.unlock = release);
            }).catch(() => resolve(false));
        });
        if (!locked) this.reportTaken(machine!);
        return locked;
    }
}

export const running = new Running();
