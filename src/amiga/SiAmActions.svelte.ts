// Central definition of all actions of the window (see SiAmActions.qml)

import { amiga, type Disk } from './amiga.svelte';

export type Request = { title: string, text: string, okLabel: string, accept: () => void };

// Larger files are no floppy disks
const maxDiskSize = 8 * 1024 * 1024;

class Actions {

    showToolbar = $state(true);
    showStatusBar = $state(true);
    showAbout = $state(false);
    fullscreen = $state(false);
    request = $state<Request | null>(null);         // The question the user has to answer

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
        const free = amiga.drives.slice(nr).filter((drive) => drive.connected).length;
        const chosen = files.slice(0, Math.max(free, 1));
        if (chosen.length === 0) return;

        const large = chosen.find((file) => file.size > maxDiskSize);
        if (large) {
            amiga.error = `${large.name} is not a floppy disk.`;
            return;
        }

        const start = !amiga.poweredOn;
        if (start) amiga.prepareAudio();

        this.proceedWithUnsavedDisk(chosen.map((_, i) => nr + i), async () => {

            try {
                const disks: Disk[] = await Promise.all(chosen.map(async (file) =>
                    ({ name: file.name, data: new Uint8Array(await file.arrayBuffer()) })));
                amiga.error = '';
                for (const [i, disk] of disks.entries()) await amiga.insertDisk(nr + i, disk);
                if (start && !amiga.error) await amiga.run();
            } catch (e) {
                amiga.error = (e as Error).message;
            }
        });
    }

    // Asks for a disk image
    chooseDisk(nr: number) {
        const input = document.createElement('input');
        input.type = 'file';
        input.multiple = nr === 0;
        input.onchange = () => this.insertFiles(nr, [...input.files ?? []]);
        input.click();
    }

    ejectDisk(nr: number) {
        this.proceedWithUnsavedDisk([nr], () => amiga.ejectDisk(nr));
    }

    // Inserts one of the disks that belong to the machine
    insertMedium(nr: number, disk: Disk) {
        this.proceedWithUnsavedDisk([nr], () => amiga.insertDisk(nr, disk));
    }

    // Called before the machine is closed. Returns false if the user has to answer a question first.
    mayClose(proceed: () => void) {
        this.request = null;
        this.proceedWithUnsavedDisk([0, 1], () => { });
        if (this.request) (this.request as Request).accept = proceed;
        return !this.request;
    }

    toggleFullscreen() {
        const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        change.catch((e: Error) => amiga.error = e.message);
    }
}

export const actions = new Actions();
