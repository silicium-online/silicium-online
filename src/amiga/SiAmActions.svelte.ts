// Central definition of all actions of the window (see SiAmActions.qml)

import { chooseFiles } from '../emulator/files';
import { preferences } from '../preferences.svelte';
import { amiga, type Disk, type Option } from './amiga.svelte';

export type Request = { title: string, text: string, okLabel: string, accept: () => void };

// Larger files are no floppy disks
const maxDiskSize = 8 * 1024 * 1024;

class Actions {

    showToolbar = $state(true);
    showSettings = $state(false);
    showAbout = $state(false);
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
        if (start) amiga.prepareAudio();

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

    // Called before the machine is closed. Returns false if the user has to answer a question first.
    mayClose(proceed: () => void) {

        if (amiga.saving) return false;
        this.request = null;

        const [lost] = amiga.unsavable;
        if (lost) {
            this.request = {
                title: `Drive ${lost} contains an unsaved disk.`,
                text: amiga.isReadOnly ? 'This machine is read-only. Your changes will be lost if you proceed.'
                    : 'Only the disks the machine starts with are saved. Your changes will be lost if you proceed.',
                okLabel: 'Proceed', accept: () => this.saveAndClose(proceed)
            };
            return false;
        }
        if (!amiga.isModified) return true;
        this.saveAndClose(proceed);
        return false;
    }

    private async saveAndClose(proceed: () => void) {
        try {
            if (amiga.isModified) await amiga.save();
            proceed();
        } catch (e) {
            this.request = {
                title: 'The machine can\'t be saved.',
                text: `${(e as Error).message}\n\nYour changes will be lost if you proceed.`,
                okLabel: 'Proceed', accept: proceed
            };
        }
    }

    toggleFullscreen() {
        const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        change.catch((e: Error) => amiga.error = e.message);
    }
}

export const actions = new Actions();
