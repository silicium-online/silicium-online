// Central definition of all actions of the hub (see HubActions.qml)

import { router } from '../router.svelte';
import { amiga } from '../amiga/amiga.svelte';
import { canStart, library, type Machine } from './library.svelte';

class Actions {

    showToolbar = $state(true);
    showSidebar = $state(true);
    showAbout = $state(false);
    editing = $state('');                                   // The machine whose name is being edited
    deleting = $state.raw<Machine | null>(null);            // The machine the user is asked about
    creating = $state(false);

    start(machine: Machine | undefined) {
        if (!machine || !canStart(machine)) return;

        // Browsers only allow sound if it is requested right after the click
        amiga.prepareAudio();
        router.open(machine.key);
    }

    // Asks for the disks of a new machine
    chooseFiles() {
        const input = document.createElement('input');
        input.type = 'file';
        input.multiple = true;
        input.onchange = () => this.create([...input.files ?? []]);
        input.click();
    }

    // Creates a machine and starts it
    async create(files: File[]) {
        if (files.length === 0 || this.creating) return;
        amiga.prepareAudio();
        this.creating = true;
        const key = await library.create(files);
        this.creating = false;
        if (key) router.open(key);
    }

    rename(machine: Machine) {
        this.showSidebar = true;
        library.selected = machine.key;
        this.editing = machine.key;
    }

    toggleFullscreen() {
        const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        change.catch((e: Error) => library.error = e.message);
    }
}

export const actions = new Actions();
