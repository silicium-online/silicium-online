// The connection between the emulator and the user interface

import { audio } from '../emulator/audio.svelte';
import { RetroShell } from '../emulator/retro-shell.svelte';
import { steps, type Step } from '../emulator/inspector/debugger';
import { loadCore } from '../emulator/core';
import { InsertedMedia } from '../emulator/media';
import { scriptFile, type Medium } from '../emulator/script';
import { defaultJoystick, TouchStick } from '../emulator/touch-stick';
import { fullArea, Video } from '../emulator/video';
import { isWritable, library, snapshotsOf, type Machine } from '../hub/library.svelte';
import { encode, manifestFile, snapshotFiles, snapshotFolder, type RVMFile, type Snapshot } from '../hub/rvm';
import type { AtariCore } from './core';
import { visibleArea } from './cutout';
import { Inspector } from './inspector.svelte';
import { buttonKeys, fire, keypadKeys, stickActions, switches, switchKeys } from './keys';
import type { Model } from './models';
import { readPalette } from './palette';
import { changedSetup, mediaFormat, storeSetup, type Setup } from './workspace';
import type { StickAction } from '../preferences.svelte';
import { Sticks } from '../emulator/key-sets.svelte';
import type { Device } from '../emulator/ports';

// The device of the user that operates a controller

// The controllers that can be connected to the console (numbered as in ControlPortDevice)
export const controllers = { none: 0, joystick: 1, paddles: 2, keypad: 3 };

// The video standards (see TIARevision)
const standards = ['NTSC', 'PAL', 'SECAM', 'NTSC50', 'PAL60', 'SECAM60'];

const noCartridge = () => ({ inserted: false, title: '', type: '' });

// The options that are shown in the settings window
const options = ['ATARI.WARP_MODE', 'ATARI.VSYNC', 'ATARI.SPEED_BOOST', 'ATARI.RUN_AHEAD',
    'TIA.REVISION', 'TIA.AUTO_DETECT', 'TIA.COLLISIONS', 'MEM.INIT_PATTERN',
    'AUTOFIRE.ENABLE', 'AUTOFIRE.BURSTS', 'AUTOFIRE.BULLETS', 'AUTOFIRE.DELAY',
    'AUD.VOL0', 'AUD.VOL1', 'AUD.PAN0', 'AUD.PAN1', 'AUD.VOL_L', 'AUD.VOL_R', 'AUD.ASR', 'AUD.SAMPLING', 'AUD.BUFFER_SIZE',
    'MON.PALETTE', 'MON.BRIGHTNESS', 'MON.CONTRAST', 'MON.SATURATION',
    'MON.HZOOM', 'MON.VZOOM', 'MON.HCENTER', 'MON.VCENTER', 'VID.WHITE_NOISE', 'XRAY.COMPOSITOR',

    // Settings of a single control port, whose number comes last
    'PORT.DEVICE:0', 'PORT.DEVICE:1', 'PORT.AUTO_DETECT:0', 'PORT.AUTO_DETECT:1'] as const;
export type Option = typeof options[number];

// The place of the machine in the emulator's memory
const folder = '/machines/machine.rvm/';

const warpModes = { never: 0, always: 1 };
const warpLine = /^.*\batari set WARP_MODE\b.*$/m;

export class Atari {

    // The state of the machine, updated several times per second
    poweredOn = $state(false);
    paused = $state(false);
    warping = $state(false);
    mhz = $state(0);
    cartridge = $state(noCartridge());
    blackWhite = $state(false);             // The position of the switches
    easyA = $state(false);
    easyB = $state(false);

    // The settings, updated after each change
    config = $state.raw({} as Record<Option, number>);

    // The state of the page
    loaded = $state(false);
    starting = $state(false);               // The machine is being set up
    saving = $state(false);                 // The settings are being saved
    busy = $state(false);                   // A snapshot is being saved or restored
    restored = $state(false);               // The settings come from a snapshot
    message = $state('');                   // Shown in the status bar for a moment
    media = $state.raw<Medium[]>([]);       // All media that belong to the machine
    mouseCaptured = $state(false);
    ports = $state<[Device, Device]>([defaultJoystick(), 'none']);
    error = $state('');

    suspended = false;                      // The user visits the hub
    ignoresPads = false;                    // A dialog is open
    shell = new RetroShell(() => this.commandExecuted());
    inspector = new Inspector();
    readonly stepsCycles = true;

    private stepping = false;               // The machine runs for a moment, which is not shown
    private continues = false;              // The machine was not paused at this moment
    private machine = $state.raw<Machine>();
    private core!: AtariCore;
    private video!: Video;
    private canvas!: HTMLCanvasElement;
    private lastTick = 0;
    private pressed = new Map<string, () => void>();        // The keys that are held down, and how to release them
    private sticks = new Sticks((port, action, down) => this.triggerStick(port, action, down));
    private stick = new TouchStick(stickActions, (action) => this.triggerTouch(action));
    private ready: Promise<void> = Promise.resolve();
    private frame = 0;
    private timer = 0;
    private original?: Setup;               // The settings that are stored in the machine
    private inserted = this.track([]);      // The cartridge
    private savedWarpLine = '';             // Set while the warp mode of the settings is overridden
    private forcedWarpMode = 0;             // The mode that is used in the meantime
    private traits = '';                    // Describes the visible part of the picture
    private zoomedOut = false;              // The whole texture is shown
    private refreshRate = 0;
    private frameTimes: number[] = [];
    private pending?: Snapshot;             // Restored as soon as the machine runs
    private messageTimer = 0;
    private session = 0;                    // Changes when the machine is closed

    // Loads the emulator in the background. All other functions wait for it. Each machine gets an
    // emulator of its own, so nothing is left over from the previous one.
    open(canvas: HTMLCanvasElement, machine?: Machine, snapshot?: Snapshot) {
        const session = ++this.session;
        this.machine = machine;
        const files = machine && library.read(machine, { snapshots: false });
        this.pending = snapshot;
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

        const [core, rvm] = await Promise.all([loadCore<AtariCore>('atari'), files]);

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

        // Without a machine, the console stays off until the user inserts a cartridge
        if (rvm) {
            this.inserted = this.track(rvm);
            this.media = rvm.filter((file) => file.path.startsWith('media/')).map(({ path, data }) => ({ name: path.slice(6), data }));
            for (const { path, data } of rvm) {
                this.passText(folder + path, (name) => this.pass(data, (ptr, size) => core._writeFile(name, ptr, size)));
            }
            this.passText(folder.slice(0, -1), (path) => this.check(core._loadVm(path)));
        }

        this.startUpdates();
    }

    private startUpdates() {
        this.frame = requestAnimationFrame(this.tick);
        this.timer = window.setInterval(() => this.updateStatus(), 100);
        audio.connect(this.core, () => performance.now() - this.lastTick <= 100).catch((e: Error) => {
            console.error(e);
            this.showMessage("The sound can't be started.");
        });
    }

    private stopUpdates() {
        cancelAnimationFrame(this.frame);
        clearInterval(this.timer);
        audio.disconnect(this.core);
    }

    // Pauses the machine while the user visits the hub. Returns a picture of the screen.
    suspend() {
        this.updateStatus();                // Saving has paused the machine for a moment
        this.continues = !this.paused;
        if (document.pointerLockElement === this.canvas) document.exitPointerLock();
        this.releaseKeys();
        this.video.draw(true);
        const picture = this.canvas.toDataURL('image/jpeg', 0.9);
        this.core._pause();
        this.updateStatus();
        this.stopUpdates();
        this.suspended = true;
        return picture;
    }

    resume() {
        if (!this.suspended) return;
        this.suspended = false;
        this.startUpdates();
        if (this.continues) this.run();
    }

    // Stops the emulator and frees its memory
    close() {

        this.session++;
        if (document.pointerLockElement === this.canvas) document.exitPointerLock();
        this.stopUpdates();
        if (this.loaded) {
            this.video.release();
            this.core._closeEmulator();
        }
        this.core = this.video = undefined!;
        this.ready = Promise.resolve();

        this.suspended = false;
        this.poweredOn = this.paused = this.warping = this.loaded = this.starting = this.mouseCaptured = false;
        this.blackWhite = this.easyA = this.easyB = this.saving = this.busy = this.restored = false;
        this.pending = undefined;
        this.showMessage('');
        this.mhz = this.lastTick = this.refreshRate = 0;
        this.cartridge = noCartridge();
        this.savedWarpLine = this.traits = '';
        this.original = undefined;
        this.config = {} as Record<Option, number>;
        this.frameTimes = [];
        this.media = [];
        this.inserted = this.track([]);
        this.machine = undefined;
        this.ports = [defaultJoystick(), 'none'];
        this.pressed.clear();
        this.sticks.clear();
        this.shell.reset();
        this.inspector.reset();
        this.stepping = false;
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
        const duration = now - this.lastTick;
        this.measureRefreshRate(duration);
        this.lastTick = now;
        if (this.loaded) this.sticks.updatePads(this.usablePorts, this.poweredOn && !this.ignoresPads && document.hasFocus());
        this.turnPaddles(duration);
        this.shell.update();
        this.inspector.update(now, this.paused);
        this.video.overlay = this.inspector.overlay;
        if (this.loaded && this.inspector.zoomsOut !== this.zoomedOut) this.updateVideo();
        if (this.poweredOn && !this.pending || this.showsNoise) this.video.draw();
        if (this.poweredOn || this.starting || this.shell.isOpen) this.core._wakeUp();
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
    get showsNoise() { return this.loaded && !this.poweredOn && !this.starting && !!this.config['VID.WHITE_NOISE']; }

    // Applies the settings that are not handled by the core
    private updateVideo() {
        const { config } = this;
        const [firstLine, lines, , allLines] = this.videoTraits;
        this.traits = this.videoTraits.slice(0, 4).join();
        this.zoomedOut = this.inspector.zoomsOut;
        this.video.setCutout(this.zoomedOut ? fullArea(this.core._texWidth(), allLines) : visibleArea({
            hZoom: config['MON.HZOOM'], vZoom: config['MON.VZOOM'], hCenter: config['MON.HCENTER'], vCenter: config['MON.VCENTER']
        }, firstLine, lines));
        this.video.draw(true);
    }

    private get videoTraits() { return this.core.HEAP32.subarray(this.core._getVideoTraits() >> 2); }

    resize(width: number, height: number) {
        this.canvas.width = width;
        this.canvas.height = height;
        if (this.loaded) this.video.draw(true);
    }

    private updateStatus() {

        const start = this.core._getStatus() >> 3;
        const [poweredOn, paused, warping, mhz, , , , progress, hasCartridge, blackWhite, easyA, easyB, device1, device2]
            = this.core.HEAPF64.slice(start, start + 14);

        this.poweredOn = !!poweredOn;
        this.paused = !!paused || this.stepping;
        this.warping = !!warping;
        this.mhz = mhz;
        this.blackWhite = !!blackWhite;
        this.easyA = !!easyA;
        this.easyB = !!easyB;

        const [title, type] = hasCartridge ? this.core.UTF8ToString(this.core._getCartridgeInfo()).split('\n') : ['', ''];
        if (title !== this.cartridge.title || type !== this.cartridge.type) this.cartridge = { inserted: !!hasCartridge, title, type };

        if (this.starting && progress) {
            this.starting = false;
            if (progress < 0) this.error = this.core.UTF8ToString(this.core._getLoadError());

            // Stay off until the user inserts a cartridge. If the machine didn't start, switch it on again to find out why.
            if (!hasCartridge) this.perform(() => this.check(this.core._powerOff()));
            else if (progress === 2) this.perform(() => this.check(this.core._run()));
            this.updateSettings();
            if (this.keepsChanges) this.original = this.setup;
            if (this.pending) this.restoreSnapshot(this.pending);
        }

        // The emulator adapts the controllers and the video standard to the game
        const { config } = this;
        if (device1 !== config['PORT.DEVICE:0'] || device2 !== config['PORT.DEVICE:1'] || this.readOption('TIA.REVISION') !== config['TIA.REVISION']) this.updateSettings();
        if (this.videoTraits.slice(0, 4).join() !== this.traits) this.updateVideo();
    }

    get standard() { return this.loaded ? standards[this.config['TIA.REVISION']] : ''; }

    //
    // Machine
    //

    run() {
        audio.prepare();
        return this.perform(() => this.check(this.core._run()));
    }

    pause() { return this.perform(() => this.check(this.core._pause())); }
    runOrPause() { return this.paused ? this.run() : this.pause(); }

    // Continues until the next instruction, cycle, line, or frame
    step(kind: Step) {
        return this.perform(async () => {
            if (!this.poweredOn || !this.paused || this.stepping) return;
            const { session, core } = this;
            this.check(core._step(steps[kind]));

            // A subroutine may take longer. In this case, the machine is shown as running.
            this.stepping = true;
            for (let i = 0; i < 6 && !core._isPaused(); i++) {
                core._wakeUp();
                await new Promise((resolve) => setTimeout(resolve, 10));
                if (session !== this.session) return;
            }
            this.stepping = false;
            this.inspector.refresh();
        });
    }

    powerOnOrOff() {
        if (!this.poweredOn) return this.run();
        if (document.pointerLockElement === this.canvas) document.exitPointerLock();
        return this.perform(() => this.check(this.core._powerOff()));
    }

    hardReset() { return this.perform(() => this.check(this.core._hardReset())); }
    softReset() { return this.perform(() => this.check(this.core._softReset())); }

    // Overrides the warp mode of the settings, or returns to it
    toggleWarp() {
        return this.perform(() => {
            if (this.starting) return;
            const configured = this.config['ATARI.WARP_MODE'];
            if (this.savedWarpLine) {
                this.writeOption('ATARI.WARP_MODE', configured);
                this.savedWarpLine = '';
            } else {
                this.savedWarpLine = this.exportConfig().match(warpLine)![0];
                this.forcedWarpMode = this.warping ? warpModes.never : warpModes.always;
                this.writeOption('ATARI.WARP_MODE', this.forcedWarpMode);
            }
        });
    }

    //
    // Settings
    //

    private updateSettings() {

        // The XRay view is blended into the picture by the browser
        if (this.readOption('XRAY.COMPOSITOR') !== 1) this.writeOption('XRAY.COMPOSITOR', 1);

        const config = {} as Record<Option, number>;
        for (const option of options) config[option] = this.readOption(option);
        if (this.savedWarpLine) config['ATARI.WARP_MODE'] = this.config['ATARI.WARP_MODE'];
        this.config = config;
        this.updateVideo();
    }

    private readOption(option: Option) {
        const [name, id] = option.split(':');
        return this.passText(name, (ptr) => this.core._getOption(ptr, Number(id ?? 0)));
    }

    // Changes an option of a single component, or of all components if the option has no number
    private writeOption(option: Option, value: number) {
        const [name, id] = option.split(':');
        this.passText(name, (ptr) => this.check(this.core._setOption(ptr, value, Number(id ?? -1))));
    }

    setOption(option: Option, value: number) { return this.setOptions({ [option]: value }); }

    setOptions(values: Partial<Record<Option, number>>) {
        const changes = (Object.entries(values) as [Option, number][]).filter(([option, value]) => this.config[option] !== value);
        if (changes.length === 0) return;
        return this.perform(() => {
            try {
                for (const [option, value] of changes) {
                    if (option === 'ATARI.WARP_MODE') this.savedWarpLine = '';
                    this.writeOption(option, value);
                }
                for (const port of [0, 1] as const) if (`PORT.DEVICE:${port}` in values || `PORT.AUTO_DETECT:${port}` in values) this.matchGame(port);
            } finally {
                this.updateSettings();
            }
        });
    }

    isModel({ preset }: Model) {
        return this.config['TIA.AUTO_DETECT'] ? preset === 'AUTO' : preset === standards[this.config['TIA.REVISION']];
    }

    // Restarts the machine as one of the models
    powerOnModel({ preset }: Model) {
        audio.prepare();
        return this.perform(() => {
            if (this.poweredOn) this.check(this.core._powerOff());
            this.writeOption('TIA.AUTO_DETECT', preset === 'AUTO' ? 1 : 0);
            if (preset !== 'AUTO') this.writeOption('TIA.REVISION', standards.indexOf(preset));
            this.updateSettings();
            this.check(this.core._run());
        });
    }

    // Returns the factory settings of some options
    defaults(names: readonly Option[]) {
        const result: Partial<Record<Option, number>> = {};
        for (const option of names) {
            const [name, id] = option.split(':');
            result[option] = this.passText(name, (ptr) => this.core._getDefault(ptr, Number(id ?? 0)));
        }
        return result;
    }

    // The colors the TIA can produce with the current settings
    get palette() { return readPalette(this.core); }

    private exportConfig() {
        const text = this.core.UTF8ToString(this.core._exportConfig());
        return this.savedWarpLine ? text.replace(warpLine, () => this.savedWarpLine) : text;
    }

    //
    // Switches and cartridge
    //

    // Presses a button of the console for a moment
    pressButton(nr: number) {
        return this.perform(async () => {
            const { core, session } = this;
            core._setSwitch(nr, 1);
            await new Promise((r) => setTimeout(r, 100));
            if (session === this.session) core._setSwitch(nr, 0);
        });
    }

    toggleSwitch(nr: number) {
        const values: Record<number, boolean> = { [switches.color]: this.blackWhite, [switches.difficultyA]: this.easyA, [switches.difficultyB]: this.easyB };
        return this.perform(() => this.core._setSwitch(nr, values[nr] ? 0 : 1));
    }

    // Inserts a cartridge and starts it
    attachCartridge({ name, data }: Medium) {
        audio.prepare();
        return this.perform(() => {
            this.releaseKeys();
            this.passText(name, (path) => this.pass(data, (ptr, size) => this.core._attachCartridge(path, ptr, size)));
            this.inserted.insert('cartridge', { name, data });

            // Without a cartridge, the CPU has stopped
            this.check(this.core._run());
        });
    }

    detachCartridge() {
        return this.perform(() => {
            this.check(this.core._detachCartridge());
            this.inserted.remove('cartridge');
        });
    }

    private track(files: RVMFile[]) { return new InsertedMedia(mediaFormat, files, () => this.machine?.manifest.name ?? 'Cartridge'); }

    // The emulator doesn't know the name of the file
    private exportCartridge(): Medium {
        return { name: `${this.cartridge.title || 'Cartridge'}.a26`, data: this.readFile((size) => this.core._exportCartridge(size)) };
    }

    // Selects the controller that is connected to the console. Without a number, it is chosen to match the game.
    connectController(port: 0 | 1, controller?: number) {
        this.releaseKeys();
        return this.setOptions(controller === undefined ? { [`PORT.AUTO_DETECT:${port}`]: 1 } : { [`PORT.AUTO_DETECT:${port}`]: 0, [`PORT.DEVICE:${port}`]: controller });
    }

    // Connects the controller of the game, unless the user has chosen one. The emulator only does this when a
    // cartridge is inserted.
    private matchGame(port: 0 | 1) {
        if (!this.cartridge.inserted || !this.readOption(`PORT.AUTO_DETECT:${port}`)) return;
        const needed = this.core.UTF8ToString(this.core._getCartridgeInfo()).split('\n')[3];
        this.writeOption(`PORT.DEVICE:${port}`,
            needed === 'PADDLE' ? controllers.paddles : needed === 'KEYPAD' ? controllers.keypad : controllers.joystick);
    }

    //
    // Saving
    //

    // Changes are only saved for the user's own machines
    get keepsChanges() { return !!this.machine && isWritable(this.machine); }

    private get setup(): Setup {
        return { config: this.exportConfig(), switches: [this.blackWhite, this.easyA, this.easyB].map(Number) };
    }

    // The settings that have to be saved when the machine is closed
    private get changes() {
        return this.original && this.loaded ? changedSetup(this.original, this.setup) : { settings: [], switches: [] };
    }

    // Checks if there is something to save
    get isModified() {
        if (!this.keepsChanges || !this.loaded) return false;
        const { settings, switches } = this.changes;
        return this.inserted.changed.length > 0 || settings.length > 0 || switches.length > 0;
    }

    // Writes the cartridge and the modified settings into the library. Throws an exception if this fails.
    async save() {

        const { session, machine } = this;
        this.saving = true;
        try {
            this.updateStatus();
            const { changes, setup } = this;
            const media = this.inserted.collect([], () => this.exportCartridge());

            // Another tab may have changed the machine, so read the script again
            const { script, paths } = await library.describe(machine!, scriptFile);
            const result = await this.inserted.store(storeSetup(script, changes), paths, media, this.media, (path) => library.readFile(machine!, path));
            await library.update(machine!, [...result.files, { path: scriptFile, data: encode(result.script) }], result.removed);
            if (session !== this.session) return;

            // From now on, only save what changes after this point
            this.original = setup;
            this.inserted.markAsSaved(media);
            this.media = [...this.media, ...result.added];
            this.restored = false;

        } finally {
            if (session === this.session) this.saving = false;
        }
    }

    //
    // RetroShell
    //

    toggleShell() {
        if (this.shell.isOpen) return this.shell.close();
        if (!this.loaded || this.starting) return;
        if (document.pointerLockElement === this.canvas) document.exitPointerLock();
        this.releaseKeys();
        this.shell.open(this.core);
    }

    openInspector() { this.inspector.open(this.core); }

    // Called after a command, which may have changed the settings and the cartridge
    private commandExecuted() {
        this.updateStatus();
        if (this.savedWarpLine && this.readOption('ATARI.WARP_MODE') !== this.forcedWarpMode) this.savedWarpLine = '';
        this.updateSettings();
        if (!this.cartridge.inserted) this.inserted.remove('cartridge');
    }

    //
    // Snapshots
    //

    // The machine as it is stored in the library, including the latest snapshots
    get stored() { return this.machine && library.find(this.machine.key); }

    // Snapshots are a part of the machine, so the user has to own it
    get canTakeSnapshot() { return this.poweredOn && this.keepsChanges && !this.starting && !this.busy && !this.saving; }
    get canRestoreSnapshot() { return this.loaded && !this.starting && !this.busy && !this.saving && snapshotsOf(this.stored).length > 0; }

    private showMessage(text: string) {
        clearTimeout(this.messageTimer);
        this.message = text;
        if (text) this.messageTimer = window.setTimeout(() => this.message = '', 3000);
    }

    // Waits until the emulator has saved or restored a snapshot. Returns false if the machine has been closed.
    private async snapshotDone() {
        const { session } = this;
        for (;;) {
            const state = this.core._getSnapshotState();
            if (state < 0) throw new Error(this.core.UTF8ToString(this.core._getSnapshotError()));
            if (state > 0) return true;
            await new Promise((r) => setTimeout(r, 10));
            if (session !== this.session) return false;
        }
    }

    // Waits until no snapshot is being saved or restored. Returns false if the machine has been closed.
    async idle() {
        const { session } = this;
        while (session === this.session && this.busy) await new Promise((r) => setTimeout(r, 20));
        return session === this.session;
    }

    takeSnapshot(capacity: number) {
        if (!this.canTakeSnapshot) return;
        this.busy = true;
        return this.perform(async () => {
            this.showMessage('Saving snapshot...');
            try {
                await this.saveSnapshot(capacity);
                this.showMessage('Snapshot saved');
            } catch (e) {
                this.showMessage('');
                throw e;
            }
        });
    }

    // Adds a snapshot to the machine. Throws an exception if this fails.
    async saveSnapshot(capacity: number) {

        const { core, session, stored } = this;
        if (!stored) throw new Error('The machine has been deleted.');
        this.busy = true;
        try {

            // The snapshot contains the warp mode of the settings, not the temporary one
            const warpMode = this.readOption('ATARI.WARP_MODE');
            if (this.savedWarpLine) this.writeOption('ATARI.WARP_MODE', this.config['ATARI.WARP_MODE']);
            try {
                this.check(core._takeSnapshot());
                if (!await this.snapshotDone()) return;
            } finally {
                if (session === this.session && this.savedWarpLine) this.writeOption('ATARI.WARP_MODE', warpMode);
            }

            // The emulator has added the snapshot to its own copy of the machine, which contains no others
            const read = (path: string) => {
                let data!: Uint8Array;
                this.passText(folder + path, (ptr) => data = this.readFile((size) => core._readFile(ptr, size)));
                return data;
            };
            const [info]: Snapshot[] = JSON.parse(new TextDecoder().decode(read(manifestFile))).snapshots;
            const files = snapshotFiles(info).map((path) => ({ path, data: read(path) }));
            for (const { path } of files) this.passText(folder + path, (ptr) => core._deleteFile(ptr));
            // Remember which cartridge is inserted
            info.disks = this.inserted.describe(this.cartridge.inserted ? ['cartridge'] : []);
            await library.addSnapshot(stored, info, files, capacity);

        } finally {
            if (session === this.session) this.busy = false;
        }
    }

    restoreLatestSnapshot() {
        if (this.canRestoreSnapshot) return this.restoreSnapshot(snapshotsOf(this.stored)[0]);
    }

    // Returns to a snapshot. Afterwards, the machine is running, even if it was paused or switched off.
    private restoreSnapshot(snapshot: Snapshot) {
        return this.perform(async () => {

            const { core, session, stored } = this;
            if (!stored) throw new Error('The machine has been deleted.');
            const path = snapshotFolder + snapshot.binary;
            this.busy = true;
            try {
                const data = await library.readFile(stored, path);
                if (session !== this.session) return;
                this.updateStatus();
                if (!this.poweredOn) this.check(core._run());
                this.releaseKeys();
                this.passText(folder + path, (name) => {
                    this.pass(data, (ptr, size) => core._writeFile(name, ptr, size));
                    this.check(core._restoreSnapshot(name));
                });
                if (!await this.snapshotDone()) return;

                this.passText(folder + path, (ptr) => core._deleteFile(ptr));

                // A paused machine would still show the previous picture
                if (this.paused) this.check(core._run());
                this.restored = true;
                this.savedWarpLine = '';
                this.updateStatus();
                this.updateSettings();
                if (this.cartridge.inserted) this.inserted.restore('cartridge', snapshot.disks?.cartridge, this.media, () => this.exportCartridge()); else this.inserted.remove('cartridge');
                this.showMessage('Snapshot restored');

            } finally {
                if (session === this.session) {
                    this.busy = false;
                    this.pending = undefined;
                }
            }
        });
    }

    // Copies a file out of the emulator's memory. The function returns its address and stores the size.
    private readFile(fn: (size: number) => number) {

        const { core } = this;
        const size = core._malloc(4);
        const ptr = fn(size);
        const length = core.HEAP32[size >> 2];
        core._free(size);
        this.check(ptr);
        const data = core.HEAPU8.slice(ptr, ptr + length);
        core._free(ptr);
        return data;
    }

    //
    // Keyboard
    //

    // Returns false if the key is not used by the emulator
    key({ code }: KeyboardEvent, down: boolean) {

        if (!this.poweredOn) return false;
        if (down ? this.sticks.press(code, this.usablePorts) : this.sticks.release(code)) return true;

        if (down) {
            const release = this.press(code);
            if (release) this.pressed.set(code, release);
            return !!release;
        }

        // Ignore keys that are not pressed
        const release = this.pressed.get(code);
        this.pressed.delete(code);
        release?.();
        return !!release;
    }

    // Returns the function that releases the key, or nothing if the key is not used
    private press(code: string): (() => void) | undefined {

        const { core } = this;

        if (code in buttonKeys) {
            core._setSwitch(buttonKeys[code], 1);
            return () => core._setSwitch(buttonKeys[code], 0);
        }
        if (code in switchKeys) {
            this.toggleSwitch(switchKeys[code]);
            return () => { };
        }
        for (const port of [0, 1] as const) {
            const key = keypadKeys[port][code];
            if (key !== undefined && this.controller(port) === controllers.keypad) {
                core._pressKeypad(port, key, 1);
                return () => core._pressKeypad(port, key, 0);
            }
        }
    }

    // Called if a key of a key set or a button of a game pad is pressed or released
    private triggerStick(port: 0 | 1, action: StickAction, down: boolean) {
        if (this.controller(port) === controllers.joystick) this.core._triggerJoystick(port, stickActions[action][down ? 'press' : 'release']);
        else if (action === 'fire') this.core._pressPaddle(port, 0, down ? 1 : 0);          // The directions are used by turnPaddles()
    }

    // Only joysticks and paddles can be operated with a key set or a game pad
    private get usablePorts() {
        return this.ports.map((device, port) => [controllers.joystick, controllers.paddles].includes(this.controller(port as 0 | 1)) ? device : 'none');
    }

    // Paddles can only be turned
    keyActions(port: 0 | 1): StickAction[] {
        switch (this.controller(port)) {
            case controllers.joystick:  return ['up', 'down', 'left', 'right', 'fire'];
            case controllers.paddles:   return ['left', 'right', 'fire'];
            default:                    return [];
        }
    }

    private controller(port: 0 | 1) { return this.config[`PORT.DEVICE:${port}`]; }

    // Turns the knobs while a key is held down. It takes about a second from one end to the other.
    private turnPaddles(duration: number) {
        if (this.paused) return;
        for (const port of [0, 1] as const) {
            const direction = Number(this.sticks.isHeld(port, 'right')) - Number(this.sticks.isHeld(port, 'left'));
            if (direction && this.controller(port) === controllers.paddles) this.core._movePaddle(port, 0, direction * 0.0018 * Math.min(duration, 100));
        }
    }

    // Browsers don't report the release of a key while another window is active
    releaseKeys() {
        if (!this.loaded) return;
        this.stick.release();
        this.sticks.releaseAll();
        for (const [code, release] of [...this.pressed]) {
            this.pressed.delete(code);
            release();
        }
    }

    //
    // Mouse
    //

    // Selects how the user operates a controller. Each input can only be used for one of them.
    connect(port: 0 | 1, input: Device) {
        this.releaseKeys();
        if (input !== 'none' && this.ports[1 - port] === input) this.ports[1 - port] = 'none';
        this.ports[port] = input;
        if (!this.ports.includes('mouse') && document.pointerLockElement === this.canvas) document.exitPointerLock();
    }

    // The on-screen joystick. The directions are -1, 0, or 1.
    moveStick(x: number, y: number) { if (this.loaded) this.stick.move(x, y); }
    pressFire(down: boolean) { if (this.loaded) this.stick.press(down); }

    private triggerTouch(action: number) {
        const port = this.ports.indexOf('touch') as 0 | 1;
        if (!this.touchesPaddle) this.core._triggerJoystick(port, action);
        else if (action === fire.press || action === fire.release) this.core._pressPaddle(port, 0, action === fire.press ? 1 : 0);
    }

    // Tells if the on-screen joystick controls a paddle
    get touchesPaddle() { return this.ports.includes('touch') && this.controller(this.ports.indexOf('touch') as 0 | 1) === controllers.paddles; }

    // 200 points turn the knob from one end to the other
    turnStick(dx: number) {
        if (this.loaded && this.touchesPaddle && !this.paused) this.core._movePaddle(this.ports.indexOf('touch'), 0, dx / 100);
    }

    captureMouse() {
        if (this.poweredOn && this.ports.includes('mouse')) {

            // Some browsers return a promise, others don't
            Promise.resolve(this.canvas.requestPointerLock() as Promise<void> | undefined).catch(() => { });
        }
    }

    // 500 points turn the knob of a paddle from one end to the other
    moveMouse(dx: number, _dy: number) {
        const port = this.ports.indexOf('mouse') as 0 | 1;
        if (this.mouseCaptured && port >= 0 && this.controller(port) === controllers.paddles) this.core._movePaddle(port, 0, dx / 250);
    }

    // The other buttons belong to the second paddle
    mouseButton(button: number, down: boolean) {
        const port = this.ports.indexOf('mouse') as 0 | 1;
        if (!this.mouseCaptured || port < 0) return;
        switch (this.controller(port)) {
            case controllers.joystick:  this.core._triggerJoystick(port, down ? fire.press : fire.release); break;
            case controllers.paddles:   this.core._pressPaddle(port, button === 0 ? 0 : 1, down ? 1 : 0); break;
        }
    }
}
