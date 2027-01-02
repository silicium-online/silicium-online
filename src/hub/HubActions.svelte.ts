// Central definition of all actions of the hub (see HubActions.qml)

import { router } from '../router.svelte';
import { layout } from '../layout.svelte';
import { running } from '../running.svelte';
import { audio } from '../emulator/audio.svelte';
import { chooseFiles } from '../emulator/files';
import { onboarding } from './onboarding/onboarding.svelte';
import { isMachine, type Item } from './transfer';
import { isWritable, library, snapshotKey, type Machine } from './library.svelte';
import type { Snapshot } from './rvm';

class Actions {

    showAbout = $state(false);
    showToolbar = $state(true);
    showStatusBar = $state(true);
    showImpressum = $state(false);
    showSettings = $state(false);
    showInfo = $state(false);                               // Shows details about the selected machine, or the one on the screen
    showAssistant = $state(false);              // Covers the selected machine
    editing = $state('');                                   // The machine or snapshot whose name is being edited
    deleting = $state.raw<Machine | null>(null);            // The machine the user is asked about
    embedding = $state.raw<Machine | null>(null);           // The machine whose line of HTML is shown
    deletingSnapshot = $state.raw<{ machine: Machine, snapshot: Snapshot } | null>(null);
    busy = $state('');                                      // Describes a task that is in progress

    // Opens a machine, and restores a snapshot if one is given. A running machine continues.
    start(machine: Machine | undefined, snapshot?: Snapshot) {
        if (!machine) return;

        // Browsers only allow sound if it is requested right after the click
        audio.prepare();
        if (snapshot) running.restore(snapshotKey(machine, snapshot)); else router.open(machine.key);
    }

    openInNewTab(machine: Machine, snapshot?: Snapshot) {
        window.open(snapshot ? snapshotKey(machine, snapshot) : machine.key, '_blank', 'noopener');
    }

    // Damaged machines have a page of their own
    get canShowInfo() {
        if (running.visible) return !!running.visible.machine;
        return !!library.current && !library.current.damage && !this.showAssistant;
    }

    // Shows the assistant for new machines
    createMachine() {
        onboarding.start();
        this.showAssistant = true;
    }

    toggleAssistant() { this.showAssistant ? this.showAssistant = false : this.createMachine(); }

    // Asks for the disks and other media of a new machine
    chooseMedia() { chooseFiles((files) => this.open(files)); }

    // Asks for machines. Folders can't be chosen, they have to be dropped.
    chooseMachines() { chooseFiles((files) => this.open(files), { accept: '.zip,.rvm' }); }

    // Imports machines, and creates a new machine for all other files
    async open(items: Item[]) {

        if (this.busy) return;
        const machines = items.filter(isMachine);
        const media = items.filter((item): item is File => !isMachine(item));

        if (media.length > 0) audio.prepare();
        if (machines.length > 0) await this.perform('Importing...', library.import(machines));
        if (media.length > 0) {
            const key = await this.perform('Creating the machine...', library.create(media));
            if (key) router.open(key);
        }
    }

    async export(machine: Machine) {
        if (!this.busy) await this.perform('Exporting...', library.export(machine));
    }

    async exportForPlayer(machine: Machine) {
        if (!this.busy) await this.perform('Exporting...', library.exportForPlayer(machine));
    }

    private async perform<T>(text: string, task: Promise<T>) {
        this.busy = text;
        try { return await task; } finally { this.busy = ''; }
    }

    rename(machine: Machine, snapshot?: Snapshot) {
        if (!isWritable(machine)) return;
        layout.showSidebar = true;
        if (snapshot) library.expanded[machine.key] = true;
        library.selected = this.editing = snapshot ? snapshotKey(machine, snapshot) : machine.key;
    }

    toggleStatusBar() { this.showStatusBar = !this.showStatusBar; }

    toggleFullscreen() {
        const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        change.catch((e: Error) => library.error = e.message);
    }
}

export const actions = new Actions();
