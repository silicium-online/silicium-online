// The connection between the emulator and the user interface

import { fetchBytes, loadCore } from '../emulator/core';
import { Video } from '../emulator/video';
import audioPlayer from '../emulator/audio-player.js?url&no-inline';
import type { AmigaCore } from './core';
import type { RVMFile } from '../hub/rvm';
import { aros } from './roms';
import { amigaKeys, joystickKeys, mouseButtons } from './keys';

export type Device = 'none' | 'mouse' | 'keys';
export type Disk = { name: string, data: Uint8Array };
export type Drive = { name: string, connected: boolean, hasDisk: boolean, modified: boolean, protected: boolean, motor: boolean, writing: boolean, track: number };

const emptyDrive = (): Drive =>
    ({ name: '', connected: false, hasDisk: false, modified: false, protected: false, motor: false, writing: false, track: 0 });

// The visible part of the picture (PAL)
const cutout = { x: 320, y: 26, w: 1384, h: 286 };

class Amiga {

    // The state of the machine, updated several times per second
    poweredOn = $state(false);
    paused = $state(false);
    warping = $state(false);
    powerLed = $state(0);
    mhz = $state(0);
    drives = $state([emptyDrive(), emptyDrive()]);

    // The state of the page
    loaded = $state(false);
    starting = $state(false);               // The machine is being set up
    media = $state.raw<Disk[]>([]);         // All disks that belong to the machine
    silent = $state(false);                 // The browser still blocks the sound
    mouseCaptured = $state(false);
    ports = $state<[Device, Device]>(['mouse', 'keys']);
    error = $state('');

    private core!: AmigaCore;
    private video!: Video;
    private canvas!: HTMLCanvasElement;
    private audio?: AudioContext;            // Shared by all machines
    private player?: Promise<AudioWorkletNode>;
    private lastTick = 0;
    private pressed = new Set<string>();
    private ready: Promise<void> = Promise.resolve();
    private frame = 0;
    private timer = 0;
    private session = 0;                    // Changes when the machine is closed

    // Loads the emulator in the background. All other functions wait for it. Each machine gets an
    // emulator of its own, so nothing is left over from the previous one.
    open(canvas: HTMLCanvasElement, name = '', files?: Promise<RVMFile[]>) {
        const session = ++this.session;
        this.canvas = canvas;
        this.starting = !!files;
        this.ready = this.load(session, name, files);
        this.ready.catch((e: Error) => {
            if (session !== this.session) return;
            this.starting = false;
            this.error = e.message;
        });
    }

    private async load(session: number, name: string, files?: Promise<RVMFile[]>) {

        if (!crossOriginIsolated) throw new Error('Threads are not available. The server has to send two special headers (see vite.config.ts).');

        const [core, rom, ext, rvm] = await Promise.all([
            loadCore<AmigaCore>('amiga'), fetchBytes(aros.rom.path), fetchBytes(aros.ext.path), files]);

        // The user has left the machine in the meantime
        if (session !== this.session) {
            core._shutdown();
            return;
        }

        this.core = core;
        this.check(core._launch());
        this.pass(rom, (ptr, size) => core._loadRom(ptr, size));
        this.pass(ext, (ptr, size) => core._loadExt(ptr, size));
        this.video = new Video(core, this.canvas, cutout);
        this.loaded = true;

        if (rvm) {

            // The names of the disks are only used for the files the user exports
            this.media = rvm.filter((file) => file.path.startsWith('media/')).map(({ path, data }) => ({ name: path.slice(6), data }));
            this.drives.forEach((drive, i) => drive.name = `${name}${i ? ` (Df${i})` : ''}`);

            const folder = '/machines/machine.rvm';
            for (const { path, data } of rvm) {
                this.passText(`${folder}/${path}`, (name) => this.pass(data, (ptr, size) => core._writeFile(name, ptr, size)));
            }
            this.passText(folder, (path) => this.check(core._loadVm(path)));

        } else {

            this.check(core._setMemory(1024, 512, 0));
            this.check(core._connectDrive(1));
        }

        this.frame = requestAnimationFrame(this.tick);
        this.timer = window.setInterval(() => this.updateStatus(), 100);
        this.connectAudio(session).catch((e: Error) => console.error(e));
    }

    // Stops the emulator and frees its memory
    close() {

        this.session++;
        cancelAnimationFrame(this.frame);
        clearInterval(this.timer);
        if (document.pointerLockElement) document.exitPointerLock();
        this.audio?.suspend().catch(() => { });
        if (this.loaded) {
            this.video.release();
            this.core._shutdown();
        }
        this.core = this.video = undefined!;
        this.ready = Promise.resolve();

        this.poweredOn = this.paused = this.warping = this.loaded = this.starting = this.silent = this.mouseCaptured = false;
        this.powerLed = this.mhz = this.lastTick = 0;
        this.drives = [emptyDrive(), emptyDrive()];
        this.media = [];
        this.ports = ['mouse', 'keys'];
        this.pressed.clear();
    }

    // Throws an exception if a function of the core has failed
    private check(ok: number) {
        if (!ok) throw new Error(this.core.UTF8ToString(this.core._getLastError()));
    }

    // Copies data into the emulator's memory and hands it over to a function
    private pass(bytes: Uint8Array, fn: (ptr: number, size: number) => number) {
        const ptr = this.core._malloc(bytes.length);
        this.core.HEAPU8.set(bytes, ptr);
        try { this.check(fn(ptr, bytes.length)); } finally { this.core._free(ptr); }
    }

    // Copies a text into the emulator's memory and hands it over to a function
    private passText(text: string, fn: (ptr: number) => void) {
        const size = this.core.lengthBytesUTF8(text) + 1;
        const ptr = this.core._malloc(size);
        this.core.stringToUTF8(text, ptr, size);
        try { fn(ptr); } finally { this.core._free(ptr); }
    }

    // Runs an action of the user and reports errors
    private async perform(action: () => void) {
        const session = this.session;
        try {
            await this.ready;
            if (session !== this.session) return;
            action();
        } catch (e) {
            if (session !== this.session) return;
            this.error = (e as Error).message;
        }
        if (this.loaded) this.updateStatus();
    }

    // Called once per screen refresh
    private tick = (now: number) => {
        this.frame = requestAnimationFrame(this.tick);
        this.lastTick = now;
        if (!this.poweredOn && !this.starting) return;
        if (this.poweredOn) this.video.draw();
        this.core._wakeUp();
    };

    resize(width: number, height: number) {
        this.canvas.width = width;
        this.canvas.height = height;
        if (this.loaded) this.video.draw(true);
    }

    private updateStatus() {

        let p = this.core._getStatus() >> 3;
        const next = () => this.core.HEAPF64[p++];

        this.poweredOn = !!next();
        this.paused = !!next();
        this.warping = !!next();
        this.powerLed = next();
        this.mhz = next();
        p += 3;
        const progress = next();
        if (this.starting && progress) {
            this.starting = false;
            if (progress < 0) this.error = this.core.UTF8ToString(this.core._getLoadError());
        }
        for (const drive of this.drives) {
            drive.connected = !!next();
            drive.hasDisk = !!next();
            drive.modified = !!next();
            drive.protected = !!next();
            drive.motor = !!next();
            drive.writing = !!next();
            drive.track = next();
        }
    }

    //
    // Audio
    //

    // Browsers only allow sound after a click or a key press. Has to be called from there.
    prepareAudio() {

        if (!this.audio) {
            const audio = this.audio = new AudioContext();
            audio.onstatechange = () => this.silent = audio.state !== 'running';
            this.silent = audio.state !== 'running';
        }

        // The promise stays open for as long as the browser blocks the sound
        if (this.audio.state !== 'running') this.audio.resume().catch(() => { });
    }

    // Connects the emulator with the speakers
    private async connectAudio(session: number) {

        this.prepareAudio();
        this.player ??= this.createPlayer(this.audio!);
        const player = await this.player;
        if (session !== this.session) return;

        // Drop the last samples of the previous machine
        player.port.postMessage(null);
        this.core._setSampleRate(this.audio!.sampleRate);
    }

    private async createPlayer(audio: AudioContext) {

        await audio.audioWorklet.addModule(new URL(audioPlayer, document.baseURI));

        // The player asks for the next samples
        const player = new AudioWorkletNode(audio, 'audio-player', { outputChannelCount: [2] });
        player.port.onmessage = () => {

            let chunk = new Float32Array(2048);
            if (this.loaded) {
                const pos = this.core._readAudio() >> 2;
                chunk = this.core.HEAPF32.slice(pos, pos + 2048);

                // Keep the emulator running in a background tab, where no pictures are drawn. A second
                // wake-up in a visible tab would make the emulator skip pictures on a 60 Hz screen.
                if (performance.now() - this.lastTick > 100) this.core._wakeUp();
            }
            player.port.postMessage(chunk, [chunk.buffer]);
        };
        player.connect(audio.destination);
        return player;
    }

    // Called on all clicks and key presses. Starts the sound if the browser has blocked it.
    unblockAudio() {
        if (this.silent) this.prepareAudio();
    }

    //
    // Machine
    //

    run() {
        this.prepareAudio();
        return this.perform(() => this.check(this.core._run()));
    }

    pause() { return this.perform(() => this.check(this.core._pause())); }
    runOrPause() { return this.paused ? this.run() : this.pause(); }

    powerOnOrOff() {
        if (!this.poweredOn) return this.run();
        if (document.pointerLockElement) document.exitPointerLock();
        return this.perform(() => this.check(this.core._powerOff()));
    }

    hardReset() { return this.perform(() => this.check(this.core._hardReset())); }
    softReset() { return this.perform(() => this.check(this.core._softReset())); }
    toggleWarp() { return this.perform(() => this.check(this.core._setWarp(this.warping ? 0 : 1))); }

    //
    // Disks
    //

    insertDisk(nr: number, disk: Disk) {
        return this.perform(() => {

            this.passText(disk.name, (name) => this.pass(disk.data, (ptr, size) => this.core._insertDisk(nr, name, ptr, size)));
            this.drives[nr].name = disk.name;
        });
    }

    ejectDisk(nr: number) { return this.perform(() => this.check(this.core._ejectDisk(nr))); }

    toggleWriteProtection(nr: number) {
        return this.perform(() => this.check(this.core._protectDisk(nr, this.drives[nr].protected ? 0 : 1)));
    }

    // Hands the disk over as a download
    exportDisk(nr: number) {
        return this.perform(() => {

            const { core } = this;
            const size = core._malloc(4);
            const ptr = core._exportDisk(nr, size);
            this.check(ptr);
            const start = core.HEAP32[size >> 2];
            const data = core.HEAPU8.slice(ptr, ptr + start);
            core._free(ptr);
            core._free(size);

            const url = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' }));
            const link = document.createElement('a');
            link.href = url;
            link.download = (this.drives[nr].name.replace(/\.[^.]*$/, '') || 'disk') + '.adf';
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 10000);
        });
    }

    //
    // Keyboard
    //

    // Returns false if the key is not used by the emulator
    key(code: string, down: boolean) {

        if (!this.poweredOn) return false;

        // Ignore keys that are not pressed
        if (!down && !this.pressed.has(code)) return false;

        const joystick = joystickKeys[code];
        const amigaKey = amigaKeys[code];
        const port = this.ports.indexOf('keys');

        if (down) this.pressed.add(code); else this.pressed.delete(code);

        if (joystick && port >= 0) {

            this.core._triggerJoystick(port, down ? joystick.press : joystick.release);

            // The opposite direction may still be held down
            if (!down && code !== 'Space') {
                for (const [other, action] of Object.entries(joystickKeys)) {
                    if (action.release === joystick.release && this.pressed.has(other)) this.core._triggerJoystick(port, action.press);
                }
            }
            return true;
        }
        if (amigaKey === undefined) return false;
        this.core._key(amigaKey, down ? 1 : 0);
        return true;
    }

    // Browsers don't report the release of a key while another window is active
    releaseKeys() {
        if (!this.loaded) return;
        const port = this.ports.indexOf('keys');
        for (const code of this.pressed) if (port >= 0 && joystickKeys[code]) this.core._triggerJoystick(port, joystickKeys[code].release);
        this.pressed.clear();
        this.core._releaseKeys();
    }

    //
    // Mouse and joystick
    //

    // A device can only be connected to one port
    connect(port: 0 | 1, device: Device) {
        this.releaseKeys();
        if (device !== 'none' && this.ports[1 - port] === device) this.ports[1 - port] = 'none';
        this.ports[port] = device;
        if (!this.ports.includes('mouse') && document.pointerLockElement) document.exitPointerLock();
    }

    captureMouse() {
        if (this.poweredOn && this.ports.includes('mouse')) {

            // Some browsers return a promise, others don't
            Promise.resolve(this.canvas.requestPointerLock() as Promise<void> | undefined).catch(() => { });
        }
    }

    moveMouse(dx: number, dy: number) {
        const port = this.ports.indexOf('mouse');
        if (this.mouseCaptured && port >= 0) this.core._moveMouse(port, dx, dy);
    }

    mouseButton(button: number, down: boolean) {
        const port = this.ports.indexOf('mouse');
        const action = mouseButtons[button];
        if (this.mouseCaptured && port >= 0 && action) this.core._triggerMouse(port, down ? action.press : action.release);
    }
}

export const amiga = new Amiga();
