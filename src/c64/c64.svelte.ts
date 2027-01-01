// The connection between the emulator and the user interface

import { audio } from '../emulator/audio.svelte';
import { RetroShell } from '../emulator/retro-shell.svelte';
import { loadCore } from '../emulator/core';
import { saveFile } from '../emulator/files';
import { defaultJoystick, TouchStick } from '../emulator/touch-stick';
import { Video } from '../emulator/video';
import { InsertedMedia } from '../emulator/media';
import { changedSettings, scriptFile, type Medium } from '../emulator/script';
import { isWritable, library, snapshotsOf, type Machine } from '../hub/library.svelte';
import { romLibrary, type RomInfo } from '../hub/roms.svelte';
import { encode, manifestFile, snapshotFiles, snapshotFolder, type RVMFile, type Snapshot } from '../hub/rvm';
import type { C64Core } from './core';
import { Inspector } from './inspector.svelte';
import { steps, type Step } from '../emulator/inspector/debugger';
import { fullArea, visibleArea } from './cutout';
import { c64Keys, mouseButtons, positionalKeys, specialKeys, stickActions } from './keys';
import { noRoms, romSlots, type RomSlot } from './roms';
import type { Model } from './models';
import { loadRomsFirst, mediaFormat, storeSettings } from './workspace';
import { preferences } from '../preferences.svelte';
import { Sticks } from '../emulator/key-sets.svelte';
import type { Device } from '../emulator/ports';

export type Drive = {
    name: string, connected: boolean, hasRom: boolean, hasDisk: boolean, modified: boolean, protected: boolean,
    red: boolean, green: boolean, spinning: boolean, writing: boolean, track: number
};

// The places a medium can be put into
const slots = ['drive8', 'drive9', 'expansion', 'datasette'] as const;
type Slot = typeof slots[number];
export type Target = Slot | 'memory';

// Larger files are no ROMs
const maxRomSize = 1024 * 1024;

const emptyDrive = (): Drive => ({
    name: '', connected: false, hasRom: false, hasDisk: false, modified: false, protected: false,
    red: false, green: false, spinning: false, writing: false, track: 0
});
const emptyTape = () => ({ connected: false, inserted: false, playing: false, motor: false, counter: 0 });

// The options that are shown in the settings window
const options = ['C64.WARP_MODE', 'C64.WARP_BOOT', 'C64.VSYNC', 'C64.SPEED_BOOST', 'C64.RUN_AHEAD',
    'VICII.REVISION', 'VICII.GRAY_DOT_BUG', 'VICII.POWER_SAVE', 'VICII.SS_COLLISIONS', 'VICII.SB_COLLISIONS',
    'SID.REV', 'SID.FILTER', 'SID.SAMPLING', 'SID.POWER_SAVE', 'CIA.REVISION', 'CIA.TIMER_B_BUG',
    'GLUE_LOGIC', 'POWER_GRID', 'MEM.INIT_PATTERN', 'DAT.CONNECT', 'MOUSE.MODEL',
    'AUTOFIRE.ENABLE', 'AUTOFIRE.BURSTS', 'AUTOFIRE.BULLETS', 'AUTOFIRE.DELAY',
    'AUD.VOL0', 'AUD.VOL1', 'AUD.VOL2', 'AUD.VOL3', 'AUD.PAN0', 'AUD.PAN1', 'AUD.PAN2', 'AUD.PAN3', 'AUD.VOLL', 'AUD.VOLR',
    'AUD.ASR', 'AUD.BUFFER_SIZE', 'MON.PALETTE', 'MON.BRIGHTNESS', 'MON.CONTRAST', 'MON.SATURATION',
    'MON.HZOOM', 'MON.VZOOM', 'MON.HCENTER', 'MON.VCENTER', 'VID.WHITE_NOISE',

    // Settings of a single chip or drive, whose number comes last
    'SID.ENABLE:1', 'SID.ENABLE:2', 'SID.ENABLE:3', 'SID.ADDRESS:1', 'SID.ADDRESS:2', 'SID.ADDRESS:3',
    'DRV.CONNECT:0', 'DRV.CONNECT:1', 'DRV.AUTO_CONFIG:0', 'DRV.AUTO_CONFIG:1', 'DRV.TYPE:0', 'DRV.TYPE:1', 'DRV.RAM:0', 'DRV.RAM:1',
    'DRV.PARCABLE:0', 'DRV.PARCABLE:1', 'DRV.POWER_SAVE:0', 'DRV.POWER_SAVE:1'] as const;
export type Option = typeof options[number];

// The place of the machine in the emulator's memory
const folder = '/machines/machine.rvm/';

const warpModes = { never: 1, always: 2 };
const warpLine = /^.*\bc64 set WARP_MODE\b.*$/m;

export class C64 {

    // The state of the machine, updated several times per second
    poweredOn = $state(false);
    paused = $state(false);
    warping = $state(false);
    mhz = $state(0);
    drives = $state([emptyDrive(), emptyDrive()]);
    tape = $state(emptyTape());
    hasCartridge = $state(false);
    keysDown = $state.raw<number[]>([]);    // The keys that are held down

    // The settings, updated after each change
    config = $state.raw({} as Record<Option, number>);
    model = $state(-1);                     // The model that fits the settings (see ModelPreset), or -1
    roms = $state.raw(noRoms());

    // The state of the page
    loaded = $state(false);
    starting = $state(false);               // The machine is being set up
    saving = $state(false);                 // The settings are being saved
    busy = $state(false);                   // A snapshot is being saved or restored
    restored = $state(false);               // The disks and settings come from a snapshot
    message = $state('');                   // Shown in the status bar for a moment
    media = $state.raw<Medium[]>([]);       // All media that belong to the machine
    mouseCaptured = $state(false);
    ports = $state<[Device, Device]>(['none', defaultJoystick()]);
    error = $state('');

    suspended = false;                      // The user visits the hub
    ignoresPads = false;                    // A dialog is open
    shell = new RetroShell(() => this.commandExecuted());
    inspector = new Inspector();
    readonly stepsCycles = true;

    private stepping = false;               // The machine runs for a moment, which is not shown
    private continues = false;              // The machine was not paused at this moment
    private machine = $state.raw<Machine>();
    private core!: C64Core;
    private video!: Video;
    private canvas!: HTMLCanvasElement;
    private lastTick = 0;
    private pressed = new Map<string, readonly number[]>();         // The keys that are held down, and the ones of the C64 (positional mapping only)
    private sticks = new Sticks((port, action, down) => this.core._triggerJoystick(port, stickActions[action][down ? 'press' : 'release']));
    private stick = new TouchStick(stickActions, (action) => this.core._triggerJoystick(this.ports.indexOf('touch'), action));
    private typed = '';                     // The key that is held down on the C64's keyboard
    private ready: Promise<void> = Promise.resolve();
    private frame = 0;
    private timer = 0;
    private original?: { config: string, roms: string };     // The settings that are stored in the machine
    private inserted = this.track([]);      // The media in the drives and ports
    private openRoms: string[] = [];        // The checksums of the free ROMs
    private savedWarpLine = '';             // Set while the warp mode of the settings is overridden
    private forcedWarpMode = 0;             // The mode that is used in the meantime
    private pal?: boolean;
    private zoomedOut = false;              // The whole texture is shown
    private refreshRate = 0;
    private frameTimes: number[] = [];
    private insertions?: number[];          // The number of inserted disks, counted since RetroShell has been opened
    private expected = new Set<number>();   // The drives the page itself has inserted a disk into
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
        this.openRoms = this.installedRoms.map(({ crc }) => crc);
        this.loaded = true;

        if (rvm) {

            this.inserted = this.track(rvm);
            this.media = rvm.filter((file) => file.path.startsWith('media/')).map(({ path, data }) => ({ name: path.slice(6), data }));
            this.drives.forEach((drive, i) => drive.name = this.defaultName(i));
            for (const { path, data } of loadRomsFirst(rvm)) {
                this.passText(folder + path, (name) => this.pass(data, (ptr, size) => core._writeFile(name, ptr, size)));
            }
            this.passText(folder.slice(0, -1), (path) => this.check(core._loadVm(path)));

        } else {
            this.check(core._run());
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
        this.hasCartridge = this.saving = this.busy = this.restored = false;
        this.pending = undefined;
        this.showMessage('');
        this.mhz = this.lastTick = this.refreshRate = 0;
        this.drives = [emptyDrive(), emptyDrive()];
        this.tape = emptyTape();
        this.keysDown = [];
        this.savedWarpLine = '';
        this.inserted = this.track([]);
        this.pal = this.original = undefined;
        this.config = {} as Record<Option, number>;
        this.roms = noRoms();
        this.frameTimes = [];
        this.media = [];
        this.machine = undefined;
        this.ports = ['none', defaultJoystick()];
        this.pressed.clear();
        this.sticks.clear();
        this.shell.reset();
        this.inspector.reset();
        this.stepping = false;
        this.insertions = undefined;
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
        if (this.loaded) this.sticks.updatePads(this.ports, this.poweredOn && !this.ignoresPads && document.hasFocus());
        this.updateKeys();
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
        const { config, core } = this;
        this.zoomedOut = this.inspector.zoomsOut;
        this.video.setCutout(this.zoomedOut ? fullArea(core._texWidth(), core._texHeight()) : visibleArea({
            hZoom: config['MON.HZOOM'], vZoom: config['MON.VZOOM'], hCenter: config['MON.HCENTER'], vCenter: config['MON.VCENTER']
        }, !!core._isPal()));
        this.video.draw(true);
    }

    resize(width: number, height: number) {
        this.canvas.width = width;
        this.canvas.height = height;
        if (this.loaded) this.video.draw(true);
    }

    private updateStatus() {

        let p = this.core._getStatus() >> 3;
        const next = () => this.core.HEAPF64[p++];

        this.poweredOn = !!next();
        this.paused = !!next() || this.stepping;
        this.warping = !!next();
        this.mhz = next();
        p += 3;
        const progress = next();
        if (this.starting && progress) {
            this.starting = false;
            if (progress < 0) this.error = this.core.UTF8ToString(this.core._getLoadError());

            // Switch the machine on again to find out why this has failed
            if (progress === 2) this.perform(() => this.check(this.core._run()));
            this.updateSettings();
            if (this.keepsChanges) this.original = { config: this.exportConfig(), roms: this.romKey };
            if (this.pending) this.restoreSnapshot(this.pending);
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
            this.updateVideo();
        }
        this.updateInsertions();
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
            const configured = this.config['C64.WARP_MODE'];
            if (this.savedWarpLine) {
                this.writeOption('C64.WARP_MODE', configured);
                this.savedWarpLine = '';
            } else {
                this.savedWarpLine = this.exportConfig().match(warpLine)![0];
                this.forcedWarpMode = this.warping ? warpModes.never : warpModes.always;
                this.writeOption('C64.WARP_MODE', this.forcedWarpMode);
            }
        });
    }

    //
    // Settings
    //

    private updateSettings() {
        const config = {} as Record<Option, number>;
        for (const option of options) config[option] = this.readOption(option);
        if (this.savedWarpLine) config['C64.WARP_MODE'] = this.config['C64.WARP_MODE'];
        this.config = config;
        this.model = this.core._getModel();
        const roms = noRoms();
        for (const slot of romSlots) roms[slot.type] = this.romInfo(slot);
        this.roms = roms;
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
                    if (option === 'C64.WARP_MODE') this.savedWarpLine = '';
                    this.writeOption(option, value);
                }
            } finally {
                this.updateSettings();
            }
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

    // Turns the machine into one of the models. The video format, which depends on the revision of the VICII, stays the same.
    setModel(model: Model) { return this.perform(() => this.installModel(model)); }

    // Restarts the machine as one of the models
    powerOnModel(model: Model) {
        audio.prepare();
        return this.perform(() => {
            this.installModel(model);
            this.check(this.core._run());
        });
    }

    // The machine is switched off first, because the hardware can't be changed while it is running
    private installModel({ pal, ntsc }: Model) {
        if (this.poweredOn) this.check(this.core._powerOff());
        this.check(this.core._setModel(this.config['VICII.REVISION'] < 3 ? pal : ntsc));
        this.updateSettings();
    }

    private exportConfig() {
        const text = this.core.UTF8ToString(this.core._exportConfig());
        return this.savedWarpLine ? text.replace(warpLine, () => this.savedWarpLine) : text;
    }

    //
    // ROMs
    //

    private romInfo({ type, nr }: RomSlot): RomInfo | null {
        const [crc, title, revision, released, vendor] = this.core.UTF8ToString(this.core._getRomInfo(nr)).split('\n');
        return crc ? { crc, title, revision, released, vendor, type, platform: 'C64', ext: false } : null;
    }

    private get installedRoms() { return romSlots.flatMap(({ type }) => this.roms[type] ?? []); }
    private get romKey() { return romSlots.map(({ type }) => this.roms[type]?.crc).join(' '); }

    private readRom({ type }: RomInfo) {
        return this.readFile((size) => this.core._exportRom(romSlots.find((slot) => slot.type === type)!.nr, size));
    }

    private isOpenRom({ crc }: RomInfo) { return this.openRoms.includes(crc); }

    // Adds the installed ROMs of the user to the library, because they are about to be replaced
    private async keepRoms() {
        if (!this.machine || this.machine.isShowcase) return;
        for (const info of this.installedRoms) {
            if (!this.isOpenRom(info)) await romLibrary.add(info, this.readRom(info));
        }
    }

    // Installs the free replacements. There is none for the ROM of the drives.
    installOpenRoms() {
        return this.perform(async () => {
            await this.keepRoms();
            if (!this.core) return;
            this.check(this.core._installOpenRoms());
            this.updateSettings();
        });
    }

    // Installs a ROM of the user. The emulator finds out which one it is. Files are added to the library.
    installRom(source: File | RomInfo) {
        return this.perform(async () => {

            const isFile = source instanceof File;
            if (isFile && source.size > maxRomSize) throw new Error(`${source.name} is not a ROM.`);
            const [data] = await Promise.all([isFile ? source.arrayBuffer().then((data) => new Uint8Array(data)) : romLibrary.read(source), this.keepRoms()]);
            if (!this.core) return;

            let nr = 0;
            const hadDriveRom = this.drives[0].hasRom;
            this.pass(data, (ptr, size) => nr = this.core._loadRom(ptr, size));

            // Disks that have been waiting for the ROM can be used now
            if (!hadDriveRom && romSlots.find((slot) => slot.nr === nr)?.type === 'C64_VC1541') {
                for (const drive of [0, 1] as const) if (this.drives[drive].hasDisk) this.writeOption(`DRV.CONNECT:${drive}`, 1);
            }
            this.updateSettings();
            const info = this.roms[romSlots.find((slot) => slot.nr === nr)!.type];
            if (isFile && info && !this.isOpenRom(info)) await romLibrary.add(info, this.readRom(info));
        });
    }

    // The drives don't work without their ROM, so they are disconnected
    deleteRom({ type, nr }: RomSlot) {
        return this.perform(async () => {
            await this.keepRoms();
            if (!this.core) return;
            if (type === 'C64_VC1541') for (const drive of [0, 1] as const) this.writeOption(`DRV.CONNECT:${drive}`, 0);
            this.check(this.core._deleteRom(nr));
            this.updateSettings();
        });
    }

    //
    // Saving
    //

    // Changes are only saved for the user's own machines
    get keepsChanges() { return !!this.machine && isWritable(this.machine); }
    get isReadOnly() { return !!this.machine && !isWritable(this.machine); }

    // The settings that have to be saved when the machine is closed
    private get settings() {
        const { original } = this;
        if (!original || !this.loaded) return { lines: [], romsChanged: false };
        return { lines: changedSettings(original.config, this.exportConfig()), romsChanged: this.romKey !== original.roms };
    }

    // Checks if there is something to save
    get isModified() {
        if (!this.keepsChanges || !this.loaded) return false;
        const { lines, romsChanged } = this.settings;
        return this.modified.length > 0 || this.inserted.changed.length > 0 || lines.length > 0 || romsChanged;
    }

    // Writes the media and the modified settings into the library. Throws an exception if this fails.
    async save() {

        const { session, machine } = this;
        const running = this.poweredOn && !this.paused;
        this.saving = true;
        try {

            // Don't interrupt a write access
            for (let i = 0; i < 30 && this.drives.some((drive) => drive.writing); i++) await new Promise((r) => setTimeout(r, 100));
            if (session !== this.session) return;

            if (running) this.check(this.core._pause());
            this.updateStatus();
            const media = this.inserted.collect(this.modified.map((nr) => `drive${nr}`), (slot) => this.exportMedium(slot));
            const { lines, romsChanged } = this.settings;
            const original = { config: this.exportConfig(), roms: this.romKey };
            const own = this.installedRoms.filter((info) => !this.isOpenRom(info));
            const roms = romsChanged ? {
                openRoms: own.length < this.installedRoms.length,
                files: own.map((info) => ({ crc: info.crc, data: this.readRom(info) }))
            } : undefined;

            // Another tab may have changed the machine, so read the script again
            const { script, paths } = await library.describe(machine!, scriptFile);
            const first = storeSettings(script, paths, lines, roms);
            const second = await this.inserted.store(first.script, paths, media, this.media, (path) => library.readFile(machine!, path));

            // The script comes after the files it needs
            const files = [...first.files, ...second.files];
            if (second.script !== script) files.push({ path: scriptFile, data: encode(second.script) });
            await library.update(machine!, files, [...first.removed, ...second.removed]);
            if (session !== this.session) return;

            // From now on, only save what changes after this point
            for (const { slot } of media) if (slot.startsWith('drive')) this.check(this.core._markAsSaved(Number(slot[5]) - 8));
            this.inserted.markAsSaved(media);
            this.media = [...this.media, ...second.added];
            this.original = original;
            this.restored = false;
            this.updateStatus();

        } finally {
            if (session === this.session) {
                if (running) this.core._run();
                this.saving = false;
            }
        }
    }

    //
    // Snapshots
    //

    // The machine as it is stored in the library, including the latest snapshots
    get stored() { return this.machine && library.find(this.machine.key); }

    // Snapshots are a part of the machine, so the user has to own it
    get canTakeSnapshot() { return this.poweredOn && this.keepsChanges && !this.starting && !this.busy && !this.saving; }
    get canRestoreSnapshot() { return this.loaded && !this.starting && !this.busy && !this.saving && snapshotsOf(this.stored).length > 0; }

    private defaultName(nr: number) { return `${this.machine?.manifest.name ?? ''}${nr ? ` (Drive ${8 + nr})` : ''}`; }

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
            const warpMode = this.readOption('C64.WARP_MODE');
            if (this.savedWarpLine) this.writeOption('C64.WARP_MODE', this.config['C64.WARP_MODE']);
            try {
                this.check(core._takeSnapshot());
                if (!await this.snapshotDone()) return;
            } finally {
                if (session === this.session && this.savedWarpLine) this.writeOption('C64.WARP_MODE', warpMode);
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

            // Remember which media are inserted
            info.disks = this.inserted.describe(slots.filter((slot) => this.isInserted(slot)));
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
                this.resetKeyboard();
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
                this.identifyMedia(snapshot);
                if (this.insertions) this.countInsertions();
                this.showMessage('Snapshot restored');

            } finally {
                if (session === this.session) {
                    this.busy = false;
                    this.pending = undefined;
                }
            }
        });
    }

    // Finds out which media have been inserted by a snapshot
    private identifyMedia({ disks }: Snapshot) {
        for (const slot of slots) {
            const drive = slot.startsWith('drive') && this.drives[Number(slot[5]) - 8];
            if (!this.isInserted(slot)) this.inserted.remove(slot);
            else {
                const name = this.inserted.restore(slot, disks?.[slot], this.media, () => this.exportMedium(slot, false));
                if (drive) drive.name = name;
            }
        }
    }

    //
    // Media
    //

    private track(files: RVMFile[]) {
        return new InsertedMedia(mediaFormat, files, (slot) => slot === 'drive9' ? this.defaultName(1) : this.defaultName(0));
    }

    private isInserted(slot: Slot) {
        return slot === 'expansion' ? this.hasCartridge : slot === 'datasette' ? this.tape.inserted : this.drives[slot === 'drive8' ? 0 : 1].hasDisk;
    }

    // Returns the current contents of a medium. As in the desktop app, disks become G64 files, which can store any disk.
    private exportMedium(slot: string, g64 = true): Medium {
        const { core } = this;
        if (slot === 'expansion') return { name: 'cartridge.crt', data: this.readFile((size) => core._exportCartridge(size)) };
        if (slot === 'datasette') return { name: 'tape.tap', data: this.readFile((size) => core._exportTape(size)) };
        return { name: g64 ? 'disk.g64' : 'disk.d64', data: this.readDisk(Number(slot[5]) - 8, g64) };
    }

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
            if (target === 'drive8' || target === 'drive9') {
                const nr = target === 'drive8' ? 0 : 1;
                this.expected.add(nr);
                this.drives[nr].name = name;
            }
            if (target !== 'memory') this.inserted.insert(target, { name, data });
            else this.passText('run\n', (text) => core._typeText(text));
        });
    }

    ejectDisk(nr: number) {
        return this.perform(() => {
            this.check(this.core._ejectDisk(nr));
            this.inserted.remove(`drive${8 + nr}`);
        });
    }

    toggleWriteProtection(nr: number) { return this.perform(() => this.check(this.core._toggleProtection(nr))); }

    connectDrive(nr: number, connected: boolean) { return this.setOption(nr ? 'DRV.CONNECT:1' : 'DRV.CONNECT:0', connected ? 1 : 0); }
    connectDatasette(connected: boolean) { return this.setOption('DAT.CONNECT', connected ? 1 : 0); }

    // Hands the disk over as a download
    exportDisk(nr: number) {
        return this.perform(() => {

            const data = this.readDisk(nr);
            const name = this.drives[nr].name.replace(/\.[^.]*$/, '') || 'disk';
            saveFile(name + '.d64', new Blob([data], { type: 'application/octet-stream' }));
        });
    }

    private readDisk(nr: number, g64 = false) { return this.readFile((size) => this.core._exportDisk(nr, g64 ? 1 : 0, size)); }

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

    // The numbers of the drives with modified disks
    get modified() { return this.drives.flatMap((drive, i) => drive.hasDisk && drive.modified ? [8 + i] : []); }

    detachCartridge() {
        return this.perform(() => {
            this.check(this.core._detachCartridge());
            this.inserted.remove('expansion');
        });
    }

    ejectTape() {
        return this.perform(() => {
            this.check(this.core._ejectTape());
            this.inserted.remove('datasette');
        });
    }

    rewindTape() { return this.perform(() => this.check(this.core._rewindTape())); }
    playOrStopTape() { return this.perform(() => this.check(this.tape.playing ? this.core._stopTape() : this.core._playTape())); }

    //
    // RetroShell
    //

    toggleShell() {
        if (this.shell.isOpen) return this.shell.close();
        if (!this.loaded || this.starting) return;
        if (document.pointerLockElement === this.canvas) document.exitPointerLock();
        this.releaseKeys();
        if (!this.insertions) this.countInsertions();
        this.shell.open(this.core);
    }

    openInspector() { this.inspector.open(this.core); }

    // Called after a command, which may have changed the settings and the media
    private commandExecuted() {
        this.updateStatus();
        if (this.savedWarpLine && this.readOption('C64.WARP_MODE') !== this.forcedWarpMode) this.savedWarpLine = '';
        this.updateSettings();
        for (const slot of slots) if (!this.isInserted(slot)) this.inserted.remove(slot);
    }

    // RetroShell can insert disks, too. They are handled as if they had been inserted by a snapshot.
    private updateInsertions() {
        const { insertions } = this;
        if (!insertions) return;
        for (const [i, drive] of this.drives.entries()) {
            const count = this.core._getInsertions(i);
            if (count === insertions[i] || !drive.hasDisk) continue;
            insertions[i] = count;
            if (this.expected.delete(i)) continue;
            const slot = i ? 'drive9' : 'drive8';
            void this.perform(() => { drive.name = this.inserted.restore(slot, { name: 'Disk' }, this.media, () => this.exportMedium(slot, false)); });
        }
    }

    private countInsertions() {
        this.insertions = this.drives.map((_, i) => this.core._getInsertions(i));
        this.expected.clear();
    }

    //
    // Keyboard
    //

    // Returns false if the key is not used by the emulator
    key({ code, key }: KeyboardEvent, down: boolean) {

        if (!this.poweredOn) return false;

        if (down ? this.sticks.press(code, this.ports) : this.sticks.release(code)) return true;

        // Ignore keys that are not pressed
        if (!down) return this.release(code);

        const { core } = this;
        if (preferences.controls.c64KeyMap === 'positional') {
            const keys = positionalKeys[code];
            if (!keys) return false;
            for (const nr of keys) core._key(nr, 1);
            this.pressed.set(code, keys);
            return true;
        }

        // Many characters need several keys, so a new one replaces the previous one
        const special = specialKeys[key];
        const character = key === 'Enter' ? 10 : key.length === 1 ? key.charCodeAt(0) : -1;
        if (!special && character < 0) return false;
        core._releaseKeys();
        if (special) for (const nr of special) core._key(nr, 1);
        else if (!core._pressCharacter(character)) return false;
        this.pressed.set(code, []);
        this.typed = code;
        return true;
    }

    // Returns false if the key has not been pressed
    private release(code: string) {
        const keys = this.pressed.get(code);
        if (!keys) return false;
        this.pressed.delete(code);
        if (keys.length === 0) {
            if (code === this.typed) this.core._releaseKeys();
            return true;
        }

        // Another key may hold down the same one, such as Shift
        const held = new Set([...this.pressed.values()].flat());
        for (const nr of keys) if (!held.has(nr)) this.core._key(nr, 0);
        return true;
    }

    // Presses or releases a key of the C64. The emulator does this a moment later (see keysDown).
    pressKey(nr: number, down: boolean) {
        if (this.poweredOn) this.core._key(nr, down ? 1 : 0);
    }

    private updateKeys() {
        const p = this.core._getKeys() >> 2;
        const keys: number[] = [];
        for (let i = 0; i < 66; i++) if (this.core.HEAP32[p + (i >> 5)] & 1 << (i & 31)) keys.push(i);
        if (keys.join() !== this.keysDown.join()) this.keysDown = keys;
    }

    // Browsers don't report the release of a key while another window is active. Keys that are held down on the virtual
    // keyboard are left alone, unless the user has typed something else in the meantime.
    releaseKeys() {
        if (!this.loaded) return;
        this.stick.release();
        this.sticks.releaseAll();
        for (const code of [...this.pressed.keys()]) this.release(code);
    }

    // Releases all keys
    resetKeyboard() {
        if (!this.loaded) return;
        this.releaseKeys();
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
        if (!this.ports.includes('mouse') && document.pointerLockElement === this.canvas) document.exitPointerLock();
    }

    // The on-screen joystick. The directions are -1, 0, or 1.
    moveStick(x: number, y: number) { if (this.loaded) this.stick.move(x, y); }
    pressFire(down: boolean) { if (this.loaded) this.stick.press(down); }

    captureMouse() {
        if (this.poweredOn && this.ports.includes('mouse')) {

            // Some browsers return a promise, others don't
            Promise.resolve(this.canvas.requestPointerLock() as Promise<void> | undefined).catch(() => { });
        }
    }

    moveMouse(dx: number, dy: number) {
        const port = this.ports.indexOf('mouse');
        if (this.loaded && port >= 0) this.core._moveMouse(port, dx, dy);
    }

    mouseButton(button: number, down: boolean) {
        const port = this.ports.indexOf('mouse');
        const action = mouseButtons[button];
        if (this.loaded && port >= 0 && action) this.core._triggerMouse(port, down ? action.press : action.release);
    }
}
