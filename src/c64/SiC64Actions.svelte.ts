// Central definition of all actions of the window (see SiC64Actions.qml)

import { audio } from '../emulator/audio.svelte';
import { chooseFiles } from '../emulator/files';
import { snapshotsOf } from '../hub/library.svelte';
import { preferences } from '../preferences.svelte';
import type { Medium } from '../emulator/script';
import type { C64, Target } from './c64.svelte';
import type { Model } from './models';

export type Request = { title: string, text: string, okLabel: string, accept: () => void, otherLabel?: string, other?: () => void };

// Larger files are no media of the C64
const maxSize = 16 * 1024 * 1024;

// The places a file can be put into. The first one is used if the user hasn't chosen one.
const drives: Target[] = ['drive8', 'drive9'];
const targets: Record<string, Target[]> = {
    d64: drives, g64: drives, prg: ['memory', ...drives], p00: ['memory', ...drives], t64: ['memory', ...drives],
    crt: ['expansion'], tap: ['datasette']
};

const targetsOf = (name: string): Target[] => targets[name.match(/\.([^.]*)$/)?.[1].toLowerCase() ?? ''] ?? [];

export class Actions {

    showSettings = $state(false);
    settingsPage = $state(0);                       // The window opens with the page that was shown last
    showAbout = $state(false);
    showKeyboard = $state(false);
    showInspector = $state(false);
    fullscreen = $state(false);
    showToolbar = $state(true);
    private statusBar = $state<boolean>();          // Set if the user has shown or hidden the status bar
    request = $state<Request | null>(null);         // The question the user has to answer

    constructor(private readonly c64: C64) { }

    get showStatusBar() {
        const { statusBar } = preferences.appearance;
        return this.statusBar ?? (statusBar === 'always' || statusBar === 'windows' && !this.fullscreen);
    }

    // RetroShell and the virtual keyboard need the same keys, so only one of them is open
    toggleShell() {
        this.showKeyboard = false;
        this.c64.toggleShell();
    }

    toggleKeyboard() {
        this.c64.shell.close();
        this.showKeyboard = !this.showKeyboard;
    }

    toggleStatusBar() { this.statusBar = !this.showStatusBar; }

    // Called when the machine is opened, and when the browser has entered or left the full screen mode
    updateFullscreen() {
        this.fullscreen = !!document.fullscreenElement;
        this.statusBar = undefined;
    }

    // Runs 'proceed', after asking first if one of the drives holds an unsaved disk
    private proceedWithUnsavedDisk(numbers: number[], proceed: () => void, hint = '') {

        const nr = numbers.find((nr) => this.c64.modified.includes(nr));
        if (nr === undefined) return proceed();
        this.request = {
            title: `Drive ${nr} contains an unsaved disk.`,
            text: hint + 'Your changes will be lost if you proceed.',
            okLabel: 'Proceed', accept: proceed
        };
    }

    // Asks for a medium
    choose(target?: Target) {
        chooseFiles((files) => this.insertFiles(files, target), { multiple: false });
    }

    // Uses the first file. A target that doesn't fit is replaced by one that does.
    async insertFiles([file]: File[], target?: Target) {

        if (!file) return;
        const possible = targetsOf(file.name);
        if (possible.length === 0 || file.size > maxSize) {
            this.c64.error = `${file.name} can't be used. Please choose a disk (D64 or G64), a program (PRG, P00, or T64), a tape (TAP), or a cartridge (CRT).`;
            return;
        }
        if (!this.c64.poweredOn) await this.c64.run(); else audio.prepare();
        try {
            const data = new Uint8Array(await file.arrayBuffer());
            this.insert(target && possible.includes(target) ? target : possible[0], { name: file.name, data });
        } catch (e) {
            this.c64.error = (e as Error).message;
        }
    }

    insert(target: Target, medium: Medium) {

        if (target === 'datasette' && !this.c64.tape.connected) {
            this.c64.error = 'The datasette is disconnected.';
            return;
        }
        const nr = drives.indexOf(target);
        if (nr < 0) return void this.c64.insert(target, medium);
        if (!this.checkDrive(nr)) return;
        this.proceedWithUnsavedDisk([8 + nr], async () => {
            if (!this.c64.drives[nr].connected) await this.c64.connectDrive(nr, true);
            await this.c64.insert(target, medium);
        });
    }

    // The media of the machine that fit
    included(target: Target) { return this.c64.media.filter(({ name }) => targetsOf(name).includes(target)); }

    ejectDisk(nr: number) {
        this.proceedWithUnsavedDisk([8 + nr], () => this.c64.ejectDisk(nr));
    }

    // A drive doesn't work without a ROM
    checkDrive(nr: number) {
        if (this.c64.drives[nr].hasRom) return true;
        this.request = {
            title: `Drive ${8 + nr} needs a ROM.`,
            text: 'The drives of the C64 only work with the original VC1541 ROM. If you own it, you can add it in the settings.',
            okLabel: 'Open Settings', accept: () => { this.settingsPage = 0; this.showSettings = true; }
        };
        return false;
    }

    // A disconnected drive keeps its disk
    connectDrive(nr: number, connected: boolean) {
        if (!connected || this.checkDrive(nr)) this.c64.connectDrive(nr, connected);
    }

    // Shown in the hub
    get state() { return !this.c64.poweredOn ? 'off' : this.c64.paused ? 'paused' : 'running'; }

    // Called when the user goes to the hub. Saves the changes and pauses the machine. Returns a picture of the screen,
    // or nothing if the machine has to be closed, because it is switched off or not ready.
    async suspend() {

        if (this.c64.saving || !await this.c64.idle() || !this.c64.poweredOn || this.c64.starting) return;
        this.showSettings = this.showAbout = false;
        this.request = null;
        try {
            // After a snapshot has been restored, the user is asked when the machine is closed
            if (this.c64.isModified && !this.c64.restored) await this.c64.save();
            if (this.hibernates) await this.c64.saveSnapshot(preferences.general.maxSnapshots);
        } catch (e) {
            this.c64.error = `The machine can't be saved. ${(e as Error).message}\n\nIt remains open, but your changes will be lost if you close this browser tab.`;
        }
        return this.c64.suspend();
    }

    resume() { this.c64.resume(); }

    pause() { void this.c64.pause(); }
    reset() { void this.c64.hardReset(); }

    // Also switches the machine on
    run() {
        audio.prepare();
        void this.c64.run();
    }

    // Called before the machine is closed. Returns false if this takes longer, or if the user has to answer a question first.
    mayClose(proceed: () => void) {

        if (this.c64.saving) return false;
        this.request = null;
        if (this.c64.busy) {

            // A snapshot is being saved or restored. Try again afterwards.
            this.c64.idle().then((open) => { if (open && this.mayClose(proceed)) proceed(); });
            return false;
        }
        if (!this.c64.keepsChanges && this.c64.modified.length > 0) {
            this.proceedWithUnsavedDisk(this.c64.modified, () => this.close(proceed), this.c64.isReadOnly ? 'This machine is read-only. ' : '');
            return false;
        }
        if (!this.c64.isModified && !this.hibernates) return true;
        this.close(proceed);
        return false;
    }

    // Nothing has changed since the user went to the hub
    private get hibernates() { return !this.c64.suspended && preferences.general.hibernation === 'snapshot' && this.c64.canTakeSnapshot; }

    // A snapshot brings back old media and settings. Don't replace the current ones without asking.
    private close(proceed: () => void) {

        if (!this.c64.restored || !this.c64.isModified) return void this.saveAndClose(proceed);
        this.request = {
            title: 'Do you want to save the media and settings?',
            text: 'You have restored a snapshot. Its media or settings differ from the ones the machine starts with. If you save them, they replace those.',
            okLabel: 'Save', accept: () => this.saveAndClose(proceed),
            otherLabel: 'Don\'t Save', other: () => this.saveAndClose(proceed, false)
        };
    }

    private async saveAndClose(proceed: () => void, saves = true) {
        try {
            if (saves && this.c64.isModified) await this.c64.save();
            if (this.hibernates) await this.c64.saveSnapshot(preferences.general.maxSnapshots);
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
        const proceed = () => void this.c64.takeSnapshot(maxSnapshots);
        if (fullStorage === 'delete' || snapshotsOf(this.c64.stored).length < maxSnapshots) return proceed();
        this.request = {
            title: 'Snapshot Limit Reached',
            text: 'The snapshot storage has reached maximum capacity. If you continue, the oldest snapshot will be deleted.',
            okLabel: 'Continue', accept: proceed
        };
    }

    // Restarts the machine as another model. Asks first if something gets lost.
    powerOnModel(model: Model) {
        const proceed = () => void this.c64.powerOnModel(model);
        if (!this.c64.poweredOn) return proceed();
        this.request = {
            title: 'Restart Virtual Machine',
            text: `The virtual machine is switched on. It will be set up as "${model.name}" and restarted. Everything in its memory will be lost.`,
            okLabel: 'Restart', accept: proceed
        };
    }

    toggleFullscreen() {
        const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        change.catch((e: Error) => this.c64.error = e.message);
    }
}
