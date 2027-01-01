// Central definition of all actions of the window (see Si2600Actions.qml)

import { audio } from '../emulator/audio.svelte';
import { chooseFiles } from '../emulator/files';
import { snapshotsOf } from '../hub/library.svelte';
import { preferences } from '../preferences.svelte';
import type { Medium } from '../emulator/script';
import type { Atari } from './atari.svelte';
import type { Model } from './models';

export type Request = { title: string, text: string, okLabel: string, accept: () => void, otherLabel?: string, other?: () => void };

// Larger files are no cartridges
const maxSize = 4 * 1024 * 1024;

const isCartridge = (name: string) => /\.(a26|bin)$/i.test(name);

export class Actions {

    showSettings = $state(false);
    settingsPage = $state(0);                       // The window opens with the page that was shown last
    showAbout = $state(false);
    showInspector = $state(false);
    fullscreen = $state(false);
    showToolbar = $state(true);
    private statusBar = $state<boolean>();          // Set if the user has shown or hidden the status bar
    request = $state<Request | null>(null);         // The question the user has to answer

    constructor(private readonly atari: Atari) { }

    get showStatusBar() {
        const { statusBar } = preferences.appearance;
        return this.statusBar ?? (statusBar === 'always' || statusBar === 'windows' && !this.fullscreen);
    }

    toggleStatusBar() { this.statusBar = !this.showStatusBar; }

    // Called when the machine is opened, and when the browser has entered or left the full screen mode
    updateFullscreen() {
        this.fullscreen = !!document.fullscreenElement;
        this.statusBar = undefined;
    }

    // Asks for a cartridge
    choose() { chooseFiles((files) => this.insertFiles(files), { multiple: false }); }

    // Inserts the first file
    async insertFiles([file]: File[]) {

        if (!file) return;
        if (!isCartridge(file.name) || file.size > maxSize) {
            this.atari.error = `${file.name} can't be used. Please choose a cartridge (A26 or BIN).`;
            return;
        }
        audio.prepare();
        try {
            this.insert({ name: file.name, data: new Uint8Array(await file.arrayBuffer()) });
        } catch (e) {
            this.atari.error = (e as Error).message;
        }
    }

    insert(medium: Medium) { this.atari.attachCartridge(medium); }

    // The cartridges that belong to the machine
    get included() { return this.atari.media.filter(({ name }) => isCartridge(name)); }

    // Shown in the hub
    get state() { return !this.atari.poweredOn ? 'off' : this.atari.paused ? 'paused' : 'running'; }

    // Called when the user goes to the hub. Saves the changes and pauses the machine. Returns a picture of the screen,
    // or nothing if the machine has to be closed, because it is switched off or not ready.
    async suspend() {

        if (this.atari.saving || !await this.atari.idle() || !this.atari.poweredOn || this.atari.starting) return;
        this.showSettings = this.showAbout = false;
        this.request = null;
        try {
            // After a snapshot has been restored, the user is asked when the machine is closed
            if (this.atari.isModified && !this.atari.restored) await this.atari.save();
            if (this.hibernates) await this.atari.saveSnapshot(preferences.general.maxSnapshots);
        } catch (e) {
            this.atari.error = `The machine can't be saved. ${(e as Error).message}\n\nIt remains open, but your changes will be lost if you close this browser tab.`;
        }
        return this.atari.suspend();
    }

    resume() { this.atari.resume(); }

    pause() { void this.atari.pause(); }
    reset() { void this.atari.hardReset(); }

    // Also switches the machine on
    run() {
        audio.prepare();
        void this.atari.run();
    }

    // Called before the machine is closed. Returns false if this takes longer, or if the user has to answer a question first.
    mayClose(proceed: () => void) {

        if (this.atari.saving) return false;
        this.request = null;
        if (this.atari.busy) {

            // A snapshot is being saved or restored. Try again afterwards.
            this.atari.idle().then((open) => { if (open && this.mayClose(proceed)) proceed(); });
            return false;
        }
        if (!this.atari.isModified && !this.hibernates) return true;
        this.close(proceed);
        return false;
    }

    // Nothing has changed since the user went to the hub
    private get hibernates() { return !this.atari.suspended && preferences.general.hibernation === 'snapshot' && this.atari.canTakeSnapshot; }

    // A snapshot brings back an old cartridge and old settings. Don't replace the current ones without asking.
    private close(proceed: () => void) {

        if (!this.atari.restored || !this.atari.isModified) return void this.saveAndClose(proceed);
        this.request = {
            title: 'Do you want to save the cartridge and the settings?',
            text: 'You have restored a snapshot. Its cartridge or settings differ from the ones the machine starts with. If you save them, they replace those.',
            okLabel: 'Save', accept: () => this.saveAndClose(proceed),
            otherLabel: 'Don\'t Save', other: () => this.saveAndClose(proceed, false)
        };
    }

    private async saveAndClose(proceed: () => void, saves = true) {
        try {
            if (saves && this.atari.isModified) await this.atari.save();
            if (this.hibernates) await this.atari.saveSnapshot(preferences.general.maxSnapshots);
            proceed();
        } catch (e) {
            this.request = {
                title: 'The machine can\'t be saved.',
                text: `${(e as Error).message}\n\nYour changes will be lost if you proceed.`,
                okLabel: 'Proceed', accept: proceed
            };
        }
    }

    // Takes a snapshot. Asks first if this deletes the oldest one.
    takeSnapshot() {

        const { maxSnapshots, fullStorage } = preferences.general;
        const proceed = () => void this.atari.takeSnapshot(maxSnapshots);
        if (fullStorage === 'delete' || snapshotsOf(this.atari.stored).length < maxSnapshots) return proceed();
        this.request = {
            title: 'Snapshot Limit Reached',
            text: 'The snapshot storage has reached maximum capacity. If you continue, the oldest snapshot will be deleted.',
            okLabel: 'Continue', accept: proceed
        };
    }

    // Restarts the machine as another model. Asks first if something gets lost.
    powerOnModel(model: Model) {
        const proceed = () => void this.atari.powerOnModel(model);
        if (!this.atari.poweredOn) return proceed();
        this.request = {
            title: 'Restart Virtual Machine',
            text: `The virtual machine is switched on. It will be set up as "Atari 2600 (${model.name})" and restarted. Everything in its memory will be lost.`,
            okLabel: 'Restart', accept: proceed
        };
    }

    toggleFullscreen() {
        const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        change.catch((e: Error) => this.atari.error = e.message);
    }
}
