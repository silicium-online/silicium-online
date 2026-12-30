// Central definition of all actions of the window (see SiAmActions.qml)

import { audio } from '../emulator/audio.svelte';
import { chooseFiles } from '../emulator/files';
import { preferences } from '../preferences.svelte';
import { snapshotsOf } from '../hub/library.svelte';
import { amiga, type Disk, type Option } from './amiga.svelte';

export type Request = { title: string, text: string, okLabel: string, accept: () => void, otherLabel?: string, other?: () => void };

// Larger files are no floppy disks
const maxDiskSize = 8 * 1024 * 1024;

class Actions {

    showToolbar = $state(true);
    showSettings = $state(false);
    showAbout = $state(false);
    showKeyboard = $state(false);
    fullscreen = $state(false);
    private statusBar = $state<boolean>();          // Set if the user has shown or hidden the status bar
    request = $state<Request | null>(null);         // The question the user has to answer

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

    // Runs 'proceed', after asking first if one of the drives holds an unsaved disk
    private proceedWithUnsavedDisk(drives: number[], proceed: () => void) {

        const nr = drives.find((nr) => amiga.drives[nr].hasDisk && amiga.drives[nr].modified);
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
        const free = [0, 1, 2, 3].filter((i) => i > nr && amiga.drives[i].connected);
        const targets = [nr, ...free];
        const chosen = files.slice(0, targets.length);
        if (chosen.length === 0) return;

        const large = chosen.find((file) => file.size > maxDiskSize);
        if (large) {
            amiga.error = `${large.name} is not a floppy disk.`;
            return;
        }

        const start = !amiga.poweredOn;
        if (start) audio.prepare();

        this.proceedWithUnsavedDisk(chosen.map((_, i) => targets[i]), async () => {

            try {
                const disks: Disk[] = await Promise.all(chosen.map(async (file) =>
                    ({ name: file.name, data: new Uint8Array(await file.arrayBuffer()) })));
                amiga.error = '';
                for (const [i, disk] of disks.entries()) await amiga.insertDisk(targets[i], disk);
                if (start && !amiga.error) await amiga.run();
            } catch (e) {
                amiga.error = (e as Error).message;
            }
        });
    }

    // Asks for a disk image
    chooseDisk(nr: number) {
        chooseFiles((files) => this.insertFiles(nr, files), { multiple: nr === 0 });
    }

    ejectDisk(nr: number) {
        this.proceedWithUnsavedDisk([nr], () => amiga.ejectDisk(nr));
    }

    // Inserts one of the disks that belong to the machine
    insertMedium(nr: number, disk: Disk) {
        this.proceedWithUnsavedDisk([nr], () => amiga.insertDisk(nr, disk));
    }

    // Changes the settings of the drives. Disconnecting a hard drive removes its disk.
    configureDrives(values: Partial<Record<Option, number>>) {

        const nr = amiga.modifiedHardDrives.find((nr) => values[`HDC.CONNECT:${nr as 0 | 1 | 2 | 3}`] === 0);
        if (nr === undefined) return void amiga.setOptions(values);
        this.request = {
            title: `Drive hd${nr} contains unsaved changes.`,
            text: 'Your changes will be lost if you proceed.',
            okLabel: 'Proceed', accept: () => void amiga.setOptions(values)
        };
    }

    // Shown in the hub
    get state() { return !amiga.poweredOn ? 'off' : amiga.paused ? 'paused' : 'running'; }

    // Called when the user goes to the hub. Saves the changes and pauses the machine. Returns a picture of the screen,
    // or nothing if the machine has to be closed, because it is switched off or not ready.
    async suspend() {

        if (amiga.saving || !await amiga.idle() || !amiga.poweredOn || amiga.starting) return;
        this.showSettings = this.showAbout = false;
        this.request = null;
        try {
            // After a snapshot has been restored, the user is asked when the machine is closed
            if (amiga.isModified && !amiga.restored) await amiga.save();
            if (this.hibernates) await amiga.saveSnapshot(preferences.general.maxSnapshots);
        } catch (e) {
            amiga.error = `The machine can't be saved. ${(e as Error).message}\n\nIt remains open, but your changes will be lost if you close this browser tab.`;
        }
        return amiga.suspend();
    }

    resume() { amiga.resume(); }

    // Called before the machine is closed. Returns false if the user has to answer a question first.
    mayClose(proceed: () => void) {

        if (amiga.saving) return false;
        if (amiga.busy) {

            // A snapshot is being saved or restored. Try again afterwards.
            amiga.idle().then((open) => { if (open && this.mayClose(proceed)) proceed(); });
            return false;
        }
        this.request = null;

        const [lost] = amiga.modified;
        if (lost && !amiga.keepsChanges) {
            this.request = {
                title: `Drive ${lost} contains an unsaved disk.`,
                text: `${amiga.isReadOnly ? 'This machine is read-only. ' : ''}Your changes will be lost if you proceed.`,
                okLabel: 'Proceed', accept: () => this.close(proceed)
            };
            return false;
        }
        if (!amiga.isModified && !this.hibernates) return true;
        this.close(proceed);
        return false;
    }

    // Nothing has changed since the user went to the hub
    private get hibernates() { return !amiga.suspended && preferences.general.hibernation === 'snapshot' && amiga.canTakeSnapshot; }

    // A snapshot brings back old disks and settings. Don't replace the current ones without asking.
    private close(proceed: () => void) {

        if (!amiga.restored || !amiga.isModified) return void this.saveAndClose(proceed);
        this.request = {
            title: 'Do you want to save the disks and settings?',
            text: 'You have restored a snapshot. Its disks or settings differ from the ones the machine starts with. If you save them, they replace those.',
            okLabel: 'Save', accept: () => this.saveAndClose(proceed),
            otherLabel: 'Don\'t Save', other: () => this.saveAndClose(proceed, false)
        };
    }

    private async saveAndClose(proceed: () => void, saves = true) {
        try {
            if (saves && amiga.isModified) await amiga.save();
            if (this.hibernates) await amiga.saveSnapshot(preferences.general.maxSnapshots);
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
        const proceed = () => void amiga.takeSnapshot(maxSnapshots);
        if (fullStorage === 'delete' || snapshotsOf(amiga.stored).length < maxSnapshots) return proceed();
        this.request = {
            title: 'Snapshot Limit Reached',
            text: 'The snapshot storage has reached maximum capacity. If you continue, the oldest snapshot will be deleted.',
            okLabel: 'Continue', accept: proceed
        };
    }

    toggleFullscreen() {
        const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        change.catch((e: Error) => amiga.error = e.message);
    }
}

export const actions = new Actions();
