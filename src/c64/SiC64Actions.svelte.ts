// Central definition of all actions of the window (see SiC64Actions.qml)

import { audio } from '../emulator/audio.svelte';
import { chooseFiles } from '../emulator/files';
import { preferences } from '../preferences.svelte';
import { c64, type Medium, type Target } from './c64.svelte';

export type Request = { title: string, text: string, okLabel: string, accept: () => void };

// Larger files are no media of the C64
const maxSize = 16 * 1024 * 1024;

// The places a file can be put into. The first one is used if the user hasn't chosen one.
const drives: Target[] = ['drive8', 'drive9'];
const targets: Record<string, Target[]> = {
    d64: drives, g64: drives, prg: ['memory', ...drives], p00: ['memory', ...drives], t64: ['memory', ...drives],
    crt: ['expansion'], tap: ['datasette']
};

const targetsOf = (name: string): Target[] => targets[name.match(/\.([^.]*)$/)?.[1].toLowerCase() ?? ''] ?? [];

class Actions {

    showToolbar = $state(true);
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
    private proceedWithUnsavedDisk(numbers: number[], proceed: () => void, hint = '') {

        const nr = numbers.find((nr) => c64.modified.includes(nr));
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
            c64.error = `${file.name} can't be used. Please choose a disk (D64 or G64), a program (PRG, P00, or T64), a tape (TAP), or a cartridge (CRT).`;
            return;
        }
        if (!c64.poweredOn) await c64.run(); else audio.prepare();
        try {
            const data = new Uint8Array(await file.arrayBuffer());
            this.insert(target && possible.includes(target) ? target : possible[0], { name: file.name, data });
        } catch (e) {
            c64.error = (e as Error).message;
        }
    }

    insert(target: Target, medium: Medium) {

        if (target === 'datasette' && !c64.tape.connected) {
            c64.error = 'The datasette is disconnected.';
            return;
        }
        const nr = drives.indexOf(target);
        if (nr < 0) return void c64.insert(target, medium);
        if (!this.checkDrive(nr)) return;
        this.proceedWithUnsavedDisk([8 + nr], async () => {
            if (!c64.drives[nr].connected) await c64.connectDrive(nr, true);
            await c64.insert(target, medium);
        });
    }

    // The media of the machine that fit
    included(target: Target) { return c64.media.filter(({ name }) => targetsOf(name).includes(target)); }

    ejectDisk(nr: number) {
        this.proceedWithUnsavedDisk([8 + nr], () => c64.ejectDisk(nr));
    }

    // A drive doesn't work without a ROM
    private checkDrive(nr: number) {
        if (c64.drives[nr].hasRom) return true;
        c64.error = `Drive ${8 + nr} can't be connected, because this machine has no ROM for it. ROMs can't be added to a C64 on this page yet.`;
        return false;
    }

    connectDrive(nr: number, connected: boolean) {
        if (connected) {
            if (this.checkDrive(nr)) c64.connectDrive(nr, true);
        } else {
            this.proceedWithUnsavedDisk([8 + nr], () => c64.connectDrive(nr, false));
        }
    }

    // Called before the machine is closed. Returns false if the user has to answer a question first.
    mayClose(proceed: () => void) {
        if (c64.modified.length === 0) return true;
        this.proceedWithUnsavedDisk(c64.modified, proceed, 'Disks of the C64 can\'t be saved with the machine yet, but you can export them. ');
        return false;
    }

    toggleFullscreen() {
        const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        change.catch((e: Error) => c64.error = e.message);
    }
}

export const actions = new Actions();
