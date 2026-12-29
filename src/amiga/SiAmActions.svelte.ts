// Central definition of all actions of the window (see SiAmActions.qml)

import { amiga, type Disk } from './amiga.svelte';
import { fetchBytes } from '../emulator/core';

export type Request = { title: string, text: string, okLabel: string, accept: () => void };

// Larger files are no floppy disks
const maxDiskSize = 8 * 1024 * 1024;

class Actions {

    showToolbar = $state(true);
    showStatusBar = $state(true);
    showAbout = $state(false);
    fullscreen = $state(false);
    loading = $state(false);                        // A demo is being downloaded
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

        const chosen = files.slice(0, 2 - nr);
        if (chosen.length === 0) return;

        const large = chosen.find((file) => file.size > maxDiskSize);
        if (large) {
            amiga.error = `${large.name} is not a floppy disk.`;
            return;
        }

        const start = !amiga.poweredOn;
        if (start) amiga.startAudio().catch((e: Error) => console.error(e));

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

    runBatman() {

        // The sound has to be started right after the click
        amiga.startAudio().catch((e: Error) => console.error(e));

        this.proceedWithUnsavedDisk([0, 1], async () => {

            this.loading = true;
            try {
                const names = ['Batman_Rises_disk1.adf', 'Batman_Rises_disk2.adf'];
                const disks = await Promise.all(names.map((name) => fetchBytes('showcases/batman.rvm/workspace/' + name)));
                for (const [i, data] of disks.entries()) await amiga.insertDisk(i, { name: names[i], data });
                await amiga.run();
            } catch (e) {
                amiga.error = (e as Error).message;
            }
            this.loading = false;
        });
    }

    toggleFullscreen() {
        const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        change.catch((e: Error) => amiga.error = e.message);
    }
}

export const actions = new Actions();
