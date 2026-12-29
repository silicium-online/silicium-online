// The connection between the emulator and the user interface

import { audio } from '../emulator/audio.svelte';
import { loadCore } from '../emulator/core';
import { saveFile } from '../emulator/files';
import { Video } from '../emulator/video';
import { library, type Machine } from '../hub/library.svelte';
import type { RVMFile } from '../hub/rvm';
import type { C64Core } from './core';
import { visibleArea } from './cutout';
import { c64Keys, joystickKeys, mouseButtons, specialKeys } from './keys';

export type Device = 'none' | 'mouse' | 'keys';
export type Medium = { name: string, data: Uint8Array };
export type Drive = {
    name: string, connected: boolean, hasRom: boolean, hasDisk: boolean, modified: boolean, protected: boolean,
    red: boolean, green: boolean, spinning: boolean, writing: boolean, track: number
};

// The places a medium can be put into
export type Target = 'drive8' | 'drive9' | 'memory' | 'expansion' | 'datasette';

const emptyDrive = (): Drive => ({
    name: '', connected: false, hasRom: false, hasDisk: false, modified: false, protected: false,
    red: false, green: false, spinning: false, writing: false, track: 0
});
const emptyTape = () => ({ connected: false, inserted: false, playing: false, motor: false, counter: 0 });

// The place of the machine in the emulator's memory
const folder = '/machines/machine.rvm/';

const warpModes = { never: 1, always: 2 };

class C64 {

    // The state of the machine, updated several times per second
    poweredOn = $state(false);
    paused = $state(false);
    warping = $state(false);
    mhz = $state(0);
    drives = $state([emptyDrive(), emptyDrive()]);
    tape = $state(emptyTape());
    hasCartridge = $state(false);

    // The state of the page
    loaded = $state(false);
    starting = $state(false);               // The machine is being set up
    media = $state.raw<Medium[]>([]);       // All media that belong to the machine
    mouseCaptured = $state(false);
    ports = $state<[Device, Device]>(['none', 'keys']);
    error = $state('');

    private machine = $state.raw<Machine>();
    private core!: C64Core;
    private video!: Video;
    private canvas!: HTMLCanvasElement;
    private lastTick = 0;
    private pressed = new Set<string>();
    private typed = '';                     // The key that is held down on the C64's keyboard
    private ready: Promise<void> = Promise.resolve();
    private frame = 0;
    private timer = 0;
    private whiteNoise = $state(false);     // Shown while the machine is switched off
    private savedWarpMode?: number;         // Set while the warp mode of the machine is overridden
    private pal?: boolean;
    private refreshRate = 0;
    private frameTimes: number[] = [];
    private session = 0;                    // Changes when the machine is closed

    // Loads the emulator in the background. All other functions wait for it. Each machine gets an
    // emulator of its own, so nothing is left over from the previous one.
    open(canvas: HTMLCanvasElement, machine?: Machine) {
        const session = ++this.session;
        this.machine = machine;
        const files = machine && library.read(machine, { snapshots: false });
        this.canvas = canvas;
        this.starting = !!files;
        this.ready = this.load(session, files);
        this.ready.catch((e: Error) => {
            if (session !== this.session) return;
            this.starting = false;
            this.error = e.message;
        });
    }

    private async load(session: number, files?: Promise<RVMFile[]>) {

        if (!crossOriginIsolated) throw new Error('This browser does not allow web pages to use threads, which the emulator needs. Try a normal window instead of a private one, or a newer browser.');

        const [core, rvm] = await Promise.all([loadCore<C64Core>('c64'), files]);

        // The user has left the machine in the meantime
        if (session !== this.session) {
            core._closeEmulator();
            return;
        }

        this.core = core;
        this.check(core._launch());
        this.video = new Video(core, this.canvas, { sharp: true });
        this.updateSettings();
        this.loaded = true;

        if (rvm) {

            this.media = rvm.filter((file) => file.path.startsWith('media/')).map(({ path, data }) => ({ name: path.slice(6), data }));
            this.drives.forEach((drive, i) => drive.name = `${this.machine!.manifest.name}${i ? ' (Drive 9)' : ''}`);
            for (const { path, data } of rvm) {
                this.passText(folder + path, (name) => this.pass(data, (ptr, size) => core._writeFile(name, ptr, size)));
            }
            this.passText(folder.slice(0, -1), (path) => this.check(core._loadVm(path)));

        } else {
            this.check(core._run());
        }

        this.frame = requestAnimationFrame(this.tick);
        this.timer = window.setInterval(() => this.updateStatus(), 100);
        audio.connect(core, () => performance.now() - this.lastTick <= 100).catch((e: Error) => console.error(e));
    }

    // Stops the emulator and frees its memory
    close() {

        this.session++;
        cancelAnimationFrame(this.frame);
        clearInterval(this.timer);
        if (document.pointerLockElement) document.exitPointerLock();
        audio.disconnect();
        if (this.loaded) {
            this.video.release();
            this.core._closeEmulator();
        }
        this.core = this.video = undefined!;
        this.ready = Promise.resolve();

        this.poweredOn = this.paused = this.warping = this.loaded = this.starting = this.mouseCaptured = false;
        this.hasCartridge = this.whiteNoise = false;
        this.mhz = this.lastTick = this.refreshRate = 0;
        this.drives = [emptyDrive(), emptyDrive()];
        this.tape = emptyTape();
        this.savedWarpMode = this.pal = undefined;
        this.frameTimes = [];
        this.media = [];
        this.machine = undefined;
        this.ports = ['none', 'keys'];
        this.pressed.clear();
    }

    // Throws an exception if a function of the core has failed
    private check(ok: number) {
        if (!ok) throw new Error(this.core.UTF8ToString(this.core._getLastError()));
    }

    // Copies data into the emulator's memory and hands it over to a function
    private pass(bytes: Uint8Array, fn: (ptr: number, size: number) => number) {
        const ptr = this.core._malloc(bytes.length);
        if (!ptr) throw new Error('There is not enough memory.');
        this.core.HEAPU8.set(bytes, ptr);
        try { this.check(fn(ptr, bytes.length)); } finally { this.core._free(ptr); }
    }

    // Copies a text into the emulator's memory and hands it over to a function
    private passText<T>(text: string, fn: (ptr: number) => T) {
        const size = this.core.lengthBytesUTF8(text) + 1;
        const ptr = this.core._malloc(size);
        this.core.stringToUTF8(text, ptr, size);
        try { return fn(ptr); } finally { this.core._free(ptr); }
    }

    // Runs an action of the user and reports errors
    private async perform(action: () => void | Promise<void>) {
        const session = this.session;
        try {
            await this.ready;
            if (session !== this.session) return;
            await action();
        } catch (e) {
            if (session !== this.session) return;
            this.error = (e as Error).message;
        }
        if (this.loaded) this.updateStatus();
    }

    // Called once per screen refresh
    private tick = (now: number) => {
        this.frame = requestAnimationFrame(this.tick);
        this.measureRefreshRate(now - this.lastTick);
        this.lastTick = now;
        if (this.poweredOn || this.showsNoise) this.video.draw();
        if (this.poweredOn || this.starting) this.core._wakeUp();
    };

    // The refresh rate of the screen, which is the speed of the emulator in VSYNC mode
    private measureRefreshRate(duration: number) {

        this.frameTimes.push(duration);
        if (this.frameTimes.length < 60) return;
        const rate = Math.round(1000 / this.frameTimes.sort((a, b) => a - b)[30]);
        this.frameTimes = [];
        if (rate > 0 && Math.abs(rate - this.refreshRate) > 1) this.core._setRefreshRate(this.refreshRate = rate);
    }

    // A machine that is switched off may show white noise
    get showsNoise() { return this.loaded && !this.poweredOn && !this.starting && this.whiteNoise; }

    // Applies the settings that are not handled by the core
    private updateSettings() {
        this.whiteNoise = !!this.getOption('VID.WHITE_NOISE');
        this.video.setCutout(visibleArea({
            hZoom: this.getOption('MON.HZOOM'), vZoom: this.getOption('MON.VZOOM'),
            hCenter: this.getOption('MON.HCENTER'), vCenter: this.getOption('MON.VCENTER')
        }, !!this.core._isPal()));
        this.video.draw(true);
    }

    private getOption(name: string, id = 0) { return this.passText(name, (ptr) => this.core._getOption(ptr, id)); }
    private setOption(name: string, value: number, id = 0) { this.passText(name, (ptr) => this.check(this.core._setOption(ptr, value, id))); }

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
        this.mhz = next();
        p += 3;
        const progress = next();
        if (this.starting && progress) {
            this.starting = false;
            if (progress < 0) this.error = this.core.UTF8ToString(this.core._getLoadError());

            // Switch the machine on again to find out why this has failed
            if (progress === 2) this.perform(() => this.check(this.core._run()));
            this.pal = undefined;
        }
        this.hasCartridge = !!next();
        this.tape.connected = !!next();
        this.tape.inserted = !!next();
        this.tape.playing = !!next();
        this.tape.motor = !!next();
        this.tape.counter = next();
        for (const drive of this.drives) {
            drive.connected = !!next();
            drive.hasRom = !!next();
            drive.hasDisk = !!next();
            drive.modified = !!next();
            drive.protected = !!next();
            drive.red = !!next();
            drive.green = !!next();
            drive.spinning = !!next();
            drive.writing = !!next();
            drive.track = Math.floor((next() + 1) / 2);
        }

        const pal = !!this.core._isPal();
        if (pal !== this.pal) {
            this.pal = pal;
            this.updateSettings();
        }
    }

    //
    // Machine
    //

    run() {
        audio.prepare();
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

    // Overrides the warp mode of the machine, or returns to it
    toggleWarp() {
        return this.perform(() => {
            if (this.starting) return;
            if (this.savedWarpMode === undefined) {
                this.savedWarpMode = this.getOption('C64.WARP_MODE');
                this.setOption('C64.WARP_MODE', this.warping ? warpModes.never : warpModes.always);
            } else {
                this.setOption('C64.WARP_MODE', this.savedWarpMode);
                this.savedWarpMode = undefined;
            }
        });
    }

    //
    // Media
    //

    // Inserts a disk, a tape, or a cartridge, or copies a program into the memory and runs it
    insert(target: Target, { name, data }: Medium) {
        return this.perform(() => {

            const { core } = this;
            this.passText(name, (path) => this.pass(data, (ptr, size) => {
                switch (target) {
                    case 'drive8':      return core._insertDisk(0, path, ptr, size);
                    case 'drive9':      return core._insertDisk(1, path, ptr, size);
                    case 'memory':      return core._flash(path, ptr, size);
                    case 'expansion':   return core._attachCartridge(path, ptr, size);
                    case 'datasette':   return core._insertTape(path, ptr, size);
                }
            }));
            if (target === 'drive8') this.drives[0].name = name;
            if (target === 'drive9') this.drives[1].name = name;
            if (target === 'memory') this.passText('run\n', (text) => core._typeText(text));
        });
    }

    ejectDisk(nr: number) { return this.perform(() => this.check(this.core._ejectDisk(nr))); }
    toggleWriteProtection(nr: number) { return this.perform(() => this.check(this.core._toggleProtection(nr))); }

    connectDrive(nr: number, connected: boolean) {
        return this.perform(() => this.setOption('DRV.CONNECT', connected ? 1 : 0, nr));
    }

    connectDatasette(connected: boolean) {
        return this.perform(() => this.setOption('DAT.CONNECT', connected ? 1 : 0));
    }

    // Hands the disk over as a download
    exportDisk(nr: number) {
        return this.perform(() => {

            const { core } = this;
            const size = core._malloc(4);
            const ptr = core._exportDisk(nr, size);
            const length = core.HEAP32[size >> 2];
            core._free(size);
            this.check(ptr);
            const data = core.HEAPU8.slice(ptr, ptr + length);
            core._free(ptr);
            const name = this.drives[nr].name.replace(/\.[^.]*$/, '') || 'disk';
            saveFile(name + '.d64', new Blob([data], { type: 'application/octet-stream' }));
        });
    }

    // The numbers of the drives with modified disks
    get modified() { return this.drives.flatMap((drive, i) => drive.hasDisk && drive.modified ? [8 + i] : []); }

    detachCartridge() { return this.perform(() => this.check(this.core._detachCartridge())); }
    ejectTape() { return this.perform(() => this.check(this.core._ejectTape())); }
    rewindTape() { return this.perform(() => this.check(this.core._rewindTape())); }
    playOrStopTape() { return this.perform(() => this.check(this.tape.playing ? this.core._stopTape() : this.core._playTape())); }

    //
    // Keyboard
    //

    // Returns false if the key is not used by the emulator
    key({ code, key }: KeyboardEvent, down: boolean) {

        if (!this.poweredOn) return false;

        // Ignore keys that are not pressed
        if (!down && !this.pressed.has(code)) return false;

        const joystick = joystickKeys[code];
        const port = this.ports.indexOf('keys');

        if (joystick && port >= 0) {

            if (down) this.pressed.add(code); else this.pressed.delete(code);
            this.core._triggerJoystick(port, down ? joystick.press : joystick.release);

            // The opposite direction may still be held down
            if (!down && code !== 'Space') {
                for (const [other, action] of Object.entries(joystickKeys)) {
                    if (action.release === joystick.release && this.pressed.has(other)) this.core._triggerJoystick(port, action.press);
                }
            }
            return true;
        }

        // Many characters need several keys, so a new one replaces the previous one
        const { core } = this;
        if (!down) {
            this.pressed.delete(code);
            if (code === this.typed) core._releaseKeys();
            return true;
        }
        const special = specialKeys[key];
        const character = key === 'Enter' ? 10 : key.length === 1 ? key.charCodeAt(0) : -1;
        if (!special && character < 0) return false;
        core._releaseKeys();
        if (special) for (const nr of special) core._key(nr, 1);
        else if (!core._pressCharacter(character)) return false;
        this.pressed.add(code);
        this.typed = code;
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

    // Presses keys at the same time for a moment
    typeKeys(...names: (keyof typeof c64Keys)[]) {
        return this.perform(() => { for (const name of names) this.core._typeKey(c64Keys[name]); });
    }

    typeText(text: string) {
        return this.perform(() => this.passText(text, (ptr) => this.core._typeText(ptr)));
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

export const c64 = new C64();
