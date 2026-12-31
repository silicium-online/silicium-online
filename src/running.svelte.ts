// The machines that are open. They stay open while the user visits the hub or another machine, but only the one on the
// screen runs. The address of the page tells which one this is (see router.svelte.ts).

import { router } from './router.svelte';
import { tabs, type State } from './tabs.svelte';
import { audio } from './emulator/audio.svelte';
import { library, type Machine } from './hub/library.svelte';
import type { Platform, Snapshot } from './hub/rvm';

// The part of the emulator windows that is needed here
export type Emulator = {

    readonly state: State,

    // Saves the changes and pauses the machine. Returns a picture of the screen, or nothing if the machine has to be closed.
    suspend: () => Promise<string | undefined>,
    resume: () => void,
    pause: () => void,
    reset: () => void,
    run: () => void,                        // Also switches the machine on

    // Saves the changes. Returns false if this takes longer, or if the user has to answer a question. Calls 'proceed' in this case.
    mayClose: (proceed: () => void) => boolean
};

type Target = { platform: Platform, machine?: Machine, snapshot?: Snapshot };

export class Opened {

    readonly platform: Platform;
    readonly machine?: Machine;             // Missing if an empty computer has been opened
    readonly snapshot?: Snapshot;           // Restored when the machine starts
    picture = $state('');                   // The screen at the moment the user has left the machine
    emulator = $state.raw<Emulator>();      // Set by the window of the emulator

    // The id differs each time a machine is opened. The path is the address that leads to it.
    constructor(readonly id: number, public path: string, { platform, machine, snapshot }: Target, readonly unlock: () => void) {
        this.platform = platform;
        this.machine = machine;
        this.snapshot = snapshot;
    }

    get state() { return this.emulator?.state ?? 'off'; }
}

// Each machine reserves up to 256 MB. Phones have less memory, so they replace the open machine.
const maxMachines = 4;
const isPhone = () => Math.min(screen.width, screen.height) < 600;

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

    machines = $state.raw<Opened[]>([]);
    private current = $state.raw<Opened>();         // The machine that was shown last

    readonly showsHub = $derived(isHub(router.path));
    readonly visible = $derived(this.showsHub ? undefined : this.current);
    readonly isVisible = $derived(!!this.visible);

    private busy = false;
    private restarts = false;           // The next machine is started again, even if it is open
    private task?: 'run' | 'reset';     // Carried out as soon as the next machine is on the screen
    private count = 0;
    private selection?: string;         // Selected in the hub as soon as the emulator has made way for it. May be empty.

    constructor() {

        $effect.root(() => {
            $effect(() => tabs.announce(this.machines.flatMap(({ machine, state }) => machine ? { key: machine.key, state } : [])));
        });
        library.ready.then(async () => {
            if (!isHub(router.path)) {
                const next = this.find(router.path);
                if (next) await this.enter(next, router.path); else router.commit('#/');
            }
            router.guard = (target) => this.change(target);
            router.follow();
        });
    }

    openedOf(machine: Machine | undefined) { return machine && this.machines.find((opened) => opened.machine?.key === machine.key); }

    // Checks if a machine is open in this tab
    is(machine: Machine | undefined) { return !!this.openedOf(machine); }

    // Checks if the machine with the given key is open in this tab
    isOpen(key: string) { return this.machines.some(({ machine }) => machine?.key === key); }

    // Checks if a machine is on the screen
    isShown(machine: Machine) { return !!this.visible && this.visible === this.openedOf(machine); }

    // The state of a machine that is open in this tab or in another one
    stateOf(machine: Machine): { state: State, isHere: boolean } | undefined {
        const state = this.openedOf(machine)?.state;
        if (state) return { state, isHere: true };
        const other = tabs.stateOf(machine.key);
        return other && { state: other, isHere: false };
    }

    // Restores a snapshot, even if the machine is running and has been started with the same one
    restore(target: string) {
        this.restarts = true;
        if (target === router.path) void this.change(target); else router.open(target);
    }

    // Called when a machine or a snapshot has been clicked in the sidebar. Open machines continue, all others are shown in
    // the hub. The machine on the screen is paused and makes way for the start screen.
    select(key: string) {

        const opened = this.machines.find(({ machine }) => machine?.key === key);
        if (opened && opened !== this.visible) {
            audio.prepare();
            return router.open(opened.path);
        }
        if (!this.isVisible) { library.selected = key; return; }
        this.selection = opened ? '' : key;
        router.open('#/');
    }

    // Pauses the machine on the screen, which stays there
    pause(machine: Machine) {
        if (this.isShown(machine)) this.visible!.emulator?.pause();
    }

    // Continues or resets an open machine and brings it to the screen
    run(machine: Machine) { this.perform(machine, 'run'); }
    reset(machine: Machine) { this.perform(machine, 'reset'); }

    private perform(machine: Machine, task: 'run' | 'reset') {
        if (this.isShown(machine)) return this.visible!.emulator?.[task]();
        this.task = task;
        this.select(machine.key);
    }

    // The item that is highlighted in the sidebar
    readonly selected = $derived(this.visible ? this.visible.machine?.key ?? '' : library.selected);

    // Closes a machine without saving anything
    private discard(opened: Opened) {
        this.machines = this.machines.filter((other) => other !== opened);
        if (this.current === opened) this.current = undefined;
        opened.unlock();
    }

    // Only the tab in which a machine is open can power it off
    canPowerOff(machine: Machine | undefined) { return !!machine && (this.openedOf(machine)?.state ?? 'off') !== 'off'; }

    // Checks if a machine can be started here. It may already be on the screen, but switched off.
    canPowerOn(machine: Machine) { return !machine.damage && !this.canPowerOff(machine) && !tabs.stateOf(machine.key); }

    // Switches the machine on the screen on again. Returns false if another one is meant.
    powerOn(machine: Machine) {
        if (!this.isShown(machine)) return false;
        if (this.visible?.state === 'off') this.visible.emulator?.run();
        return true;
    }

    // Saves the changes and closes the machine. If it is on the screen, it makes way for the hub.
    async powerOff(machine: Machine) {

        const opened = this.openedOf(machine);
        if (!opened || this.busy) return;
        this.busy = true;
        try {
            await this.close(opened, () => {
                if (!isHub(router.path) && !this.current) {
                    library.selected = machine.key;
                    router.commit('#/');
                }
            });
        } catch (e) { library.error = (e as Error).message; }
        this.busy = false;
    }

    async remove(machine: Machine) {
        const opened = this.openedOf(machine);
        if (opened) {
            const { visible } = this;
            this.discard(opened);
            if (opened === visible) router.commit('#/');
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

        const { visible, selection, restarts, task } = this;
        this.selection = undefined;
        this.restarts = false;
        this.task = undefined;

        if (isHub(target)) {
            if (!visible) return router.commit(target);
            return this.hide(visible, () => {
                if (selection !== undefined) library.selected = selection;
                else if (visible.machine && this.is(visible.machine)) library.selected = visible.machine.key;
                router.commit(target);
            });
        }

        // Return to an open machine
        const own = this.machines.find(({ path, machine }) => target === path || target === machine?.key);
        if (own && !restarts) {
            const show = () => {
                own.path = target;
                this.current = own;
                router.commit(target);
                own.emulator?.resume();
                if (task) own.emulator?.[task]();
            };
            return visible && visible !== own ? this.hide(visible, show) : show();
        }

        // Keep everything as it is if the machine can't be opened
        const next = this.find(target);
        const replaced = isPhone() ? this.machines[0] : this.openedOf(next?.machine);
        if (!next || !this.is(next.machine) && await this.isTaken(next.machine)) return router.stay();

        // The visible machine doesn't count if it is closed anyway
        const remaining = this.machines.filter((opened) => opened !== visible || opened.machine && opened.state !== 'off');
        if (!replaced && remaining.length >= maxMachines) {
            library.error = `You can keep up to ${maxMachines} machines open. Power one off in the sidebar first.`;
            return router.stay();
        }

        const enter = () => this.enter(next, target);
        const proceed = () => this.visible ? this.hide(this.visible, enter) : enter();
        return replaced ? this.close(replaced, proceed) : proceed();
    }

    // Pauses a machine. It is closed if it is switched off, or if it is an empty computer.
    private async hide(opened: Opened, proceed: () => void | Promise<void>) {
        const picture = opened.machine && await opened.emulator?.suspend();
        if (!picture) return this.close(opened, proceed);
        opened.picture = picture;
        return proceed();
    }

    // Closes a machine after saving its changes. The user may have to answer a question first.
    private close(opened: Opened, proceed: () => void | Promise<void>) {
        const finish = () => { this.discard(opened); return proceed(); };
        if (!opened.emulator || opened.emulator.mayClose(finish)) return finish();
    }

    private async enter(next: Target, target: string) {

        const unlock = await this.lock(next.machine);
        if (!unlock) return router.commit('#/');
        const opened = new Opened(++this.count, target, next, unlock);
        this.machines = [...this.machines, opened];
        this.current = opened;
        if (next.machine) library.selected = target;
        router.commit(target);
    }

    // Finds the machine that belongs to an address, and reports an error if there is none
    private find(target: string): Target | undefined {

        const parts = partsOf(target);
        const platform = emptyComputers[parts[0]];
        if (platform) return { platform };
        const machine = library.find(keyOf(parts.slice(0, 2)));
        if (machine?.damage) {
            library.error = `${machine.manifest.name} is damaged and can't be started. ${machine.damage}`;
            return;
        }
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

    // Reserves a machine for this tab. The browser releases it when the tab is closed. Returns a function that releases it earlier.
    private async lock(machine?: Machine): Promise<(() => void) | undefined> {

        const name = lockOf(machine);
        if (!name) return () => { };

        // Wait a moment, because the page may just have been loaded again
        const unlock = await new Promise<(() => void) | undefined>((resolve) => {
            navigator.locks.request(name, { signal: AbortSignal.timeout(1000) }, () => new Promise<void>((release) => resolve(release)))
                .catch(() => resolve(undefined));
        });
        if (!unlock) this.reportTaken(machine!);
        return unlock;
    }
}

export const running = new Running();
