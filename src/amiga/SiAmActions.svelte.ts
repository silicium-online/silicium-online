// Central definition of all actions of the window (see SiAmActions.qml)

import { audio } from '../emulator/audio.svelte';
import { chooseFiles } from '../emulator/files';
import { preferences } from '../preferences.svelte';
import { snapshotsOf } from '../hub/library.svelte';
import type { Amiga, Disk, Option } from './amiga.svelte';
import { models } from './models';

export type Request = { title: string, text: string, okLabel: string, accept: () => void, otherLabel?: string, other?: () => void };

// Larger files are no floppy disks
const maxDiskSize = 8 * 1024 * 1024;

export class Actions {

    showSettings = $state(false);
    showAbout = $state(false);
    showKeyboard = $state(false);
    showInspector = $state(false);
    fullscreen = $state(false);
    showToolbar = $state(true);
    private statusBar = $state<boolean>();          // Set if the user has shown or hidden the status bar
    request = $state<Request | null>(null);         // The question the user has to answer

    constructor(private readonly amiga: Amiga) { }

    get showStatusBar() {
        const { statusBar } = preferences.appearance;
        return this.statusBar ?? (statusBar === 'always' || statusBar === 'windows' && !this.fullscreen);
    }

    // RetroShell and the virtual keyboard need the same keys, so only one of them is open
    toggleShell() {
        this.showKeyboard = false;
        this.amiga.toggleShell();
    }

    toggleKeyboard() {
        this.amiga.shell.close();
        this.showKeyboard = !this.showKeyboard;
    }

    toggleStatusBar() { this.statusBar = !this.showStatusBar; }

    // Called when the machine is opened, and when the browser has entered or left the full screen mode
    updateFullscreen() {
        this.fullscreen = !!document.fullscreenElement;
        this.statusBar = undefined;
    }

    // Runs 'proceed', after asking first if one of the drives holds an unsaved disk
    private proceedWithUnsavedDisk(drives: number[], proceed: () => void) {

        const nr = drives.find((nr) => this.amiga.drives[nr].hasDisk && this.amiga.drives[nr].modified);
        if (nr === undefined) return proceed();
        this.request = {
            title: `Drive df${nr} contains an unsaved disk.`,
            text: 'Your changes will be lost if you proceed.',
            okLabel: 'Proceed', accept: proceed
        };
    }

    // Inserts files, starting with the given drive. A machine that is switched off starts.
    insertFiles(nr: number, files: File[]) {

        // Fill up the drives that follow, too
        const free = [0, 1, 2, 3].filter((i) => i > nr && this.amiga.drives[i].connected);
        const targets = [nr, ...free];
        const chosen = files.slice(0, targets.length);
        if (chosen.length === 0) return;

        const large = chosen.find((file) => file.size > maxDiskSize);
        if (large) {
            this.amiga.error = `${large.name} is not a floppy disk.`;
            return;
        }

        const start = !this.amiga.poweredOn;
        if (start) audio.prepare();

        this.proceedWithUnsavedDisk(chosen.map((_, i) => targets[i]), async () => {

            try {
                const disks: Disk[] = await Promise.all(chosen.map(async (file) =>
                    ({ name: file.name, data: new Uint8Array(await file.arrayBuffer()) })));
                this.amiga.error = '';
                for (const [i, disk] of disks.entries()) await this.amiga.insertDisk(targets[i], disk);
                if (start && !this.amiga.error) await this.amiga.run();
            } catch (e) {
                this.amiga.error = (e as Error).message;
            }
        });
    }

    // Asks for a disk image
    chooseDisk(nr: number) {
        chooseFiles((files) => this.insertFiles(nr, files), { multiple: nr === 0 });
    }

    ejectDisk(nr: number) {
        this.proceedWithUnsavedDisk([nr], () => this.amiga.ejectDisk(nr));
    }

    // Inserts one of the disks that belong to the machine
    insertMedium(nr: number, disk: Disk) {
        this.proceedWithUnsavedDisk([nr], () => this.amiga.insertDisk(nr, disk));
    }

    // Changes the settings of the drives. Disconnecting a hard drive removes its disk.
    configureDrives(values: Partial<Record<Option, number>>) {

        const nr = this.amiga.modifiedHardDrives.find((nr) => values[`HDC.CONNECT:${nr as 0 | 1 | 2 | 3}`] === 0);
        if (nr === undefined) return void this.amiga.setOptions(values);
        this.request = {
            title: `Drive hd${nr} contains unsaved changes.`,
            text: 'Your changes will be lost if you proceed.',
            okLabel: 'Proceed', accept: () => void this.amiga.setOptions(values)
        };
    }

    // Shown in the hub
    get state() { return !this.amiga.poweredOn ? 'off' : this.amiga.paused ? 'paused' : 'running'; }

    // Called when the user goes to the hub. Saves the changes and pauses the machine. Returns a picture of the screen,
    // or nothing if the machine has to be closed, because it is switched off or not ready.
    async suspend() {

        if (this.amiga.saving || !await this.amiga.idle() || !this.amiga.poweredOn || this.amiga.starting) return;
        this.showSettings = this.showAbout = false;
        this.request = null;
        try {
            // After a snapshot has been restored, the user is asked when the machine is closed
            if (this.amiga.isModified && !this.amiga.restored) await this.amiga.save();
            if (this.hibernates) await this.amiga.saveSnapshot(preferences.general.maxSnapshots);
        } catch (e) {
            this.amiga.error = `The machine can't be saved. ${(e as Error).message}\n\nIt remains open, but your changes will be lost if you close this browser tab.`;
        }
        return this.amiga.suspend();
    }

    resume() { this.amiga.resume(); }

    pause() { void this.amiga.pause(); }
    reset() { void this.amiga.hardReset(); }

    // Also switches the machine on
    run() {
        audio.prepare();
        void this.amiga.run();
    }

    // Called before the machine is closed. Returns false if the user has to answer a question first.
    mayClose(proceed: () => void) {

        if (this.amiga.saving) return false;
        if (this.amiga.busy) {

            // A snapshot is being saved or restored. Try again afterwards.
            this.amiga.idle().then((open) => { if (open && this.mayClose(proceed)) proceed(); });
            return false;
        }
        this.request = null;

        const [lost] = this.amiga.modified;
        if (lost && !this.amiga.keepsChanges) {
            this.request = {
                title: `Drive ${lost} contains an unsaved disk.`,
                text: `${this.amiga.isReadOnly ? 'This machine is read-only. ' : ''}Your changes will be lost if you proceed.`,
                okLabel: 'Proceed', accept: () => this.close(proceed)
            };
            return false;
        }
        if (!this.amiga.isModified && !this.hibernates) return true;
        this.close(proceed);
        return false;
    }

    // Nothing has changed since the user went to the hub
    private get hibernates() { return !this.amiga.suspended && preferences.general.hibernation === 'snapshot' && this.amiga.canTakeSnapshot; }

    // A snapshot brings back old disks and settings. Don't replace the current ones without asking.
    private close(proceed: () => void) {

        if (!this.amiga.restored || !this.amiga.isModified) return void this.saveAndClose(proceed);
        this.request = {
            title: 'Do you want to save the disks and settings?',
            text: 'You have restored a snapshot. Its disks or settings differ from the ones the machine starts with. If you save them, they replace those.',
            okLabel: 'Save', accept: () => this.saveAndClose(proceed),
            otherLabel: 'Don\'t Save', other: () => this.saveAndClose(proceed, false)
        };
    }

    private async saveAndClose(proceed: () => void, saves = true) {
        try {
            if (saves && this.amiga.isModified) await this.amiga.save();
            if (this.hibernates) await this.amiga.saveSnapshot(preferences.general.maxSnapshots);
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
        const proceed = () => void this.amiga.takeSnapshot(maxSnapshots);
        if (fullStorage === 'delete' || snapshotsOf(this.amiga.stored).length < maxSnapshots) return proceed();
        this.request = {
            title: 'Snapshot Limit Reached',
            text: 'The snapshot storage has reached maximum capacity. If you continue, the oldest snapshot will be deleted.',
            okLabel: 'Continue', accept: proceed
        };
    }

    // Restarts the machine as another model. Asks first if something gets lost.
    powerOnModel(model: number) {
        const { poweredOn, modified } = this.amiga;
        const { name } = models[model];
        const proceed = () => void this.amiga.powerOnModel(model);
        if (!poweredOn && modified.length === 0) return proceed();
        this.request = {
            title: 'Restart Virtual Machine',
            text: (poweredOn ? `The virtual machine is switched on. It will be set up as "${name}" and restarted. Everything in its memory will be lost.` : `The virtual machine will be set up as "${name}".`)
                + (modified.length > 0 ? `\n\nThere are unsaved changes in ${modified.join(', ')}. They will be lost if this model doesn't have the drive.` : ''),
            okLabel: 'Restart', accept: proceed
        };
    }

    toggleFullscreen() {
        const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        change.catch((e: Error) => this.amiga.error = e.message);
    }
}
