// The connection between the emulator and the user interface

import { fetchBytes, loadCore } from '../emulator/core';
import { saveFile } from '../emulator/files';
import { Video } from '../emulator/video';
import audioPlayer from '../emulator/audio-player.js?url&no-inline';
import type { AmigaCore } from './core';
import { isWritable, library, snapshotsOf, type Machine } from '../hub/library.svelte';
import { manifestFile, snapshotFiles, snapshotFolder, type RVMFile, type Snapshot } from '../hub/rvm';
import { changedSettings, drivesWithDisk, limitMemory, scriptFile, storeDisks, storeSettings, unpack, unpackDisks, type ModifiedDisk } from './workspace';
import { encode } from '../hub/rvm';
import { romLibrary, type RomInfo } from '../hub/roms.svelte';
import { aros, isBundled, type BundledRom } from './roms';
import { visibleArea, type Viewport } from './cutout';
import { amigaKeys, joystickKeys, mouseButtons } from './keys';

export type Device = 'none' | 'mouse' | 'keys';
export type Disk = { name: string, data: Uint8Array };
export type Drive = { name: string, connected: boolean, hasDisk: boolean, modified: boolean, protected: boolean, motor: boolean, writing: boolean, track: number };

// Larger files are no ROMs
const maxRomSize = 4 * 1024 * 1024;

const emptyDrive = (): Drive =>
    ({ name: '', connected: false, hasDisk: false, modified: false, protected: false, motor: false, writing: false, track: 0 });

// The options that are shown in the settings window
const options = ['AMIGA.VIDEO_FORMAT', 'CPU.REVISION', 'CPU.OVERCLOCKING', 'CPU.COPROCESSOR', 'AGNUS.REVISION', 'DENISE.REVISION',
    'CIA.REVISION', 'RTC.MODEL', 'MOBO.MODEL', 'MEM.CHIP_RAM', 'MEM.SLOW_RAM', 'MEM.FAST_RAM', 'MEM.MOBO_RAM', 'MEM.Z3_RAM',
    'MEM.EXT_START', 'MEM.RAM_INIT_PATTERN', 'MEM.UNMAPPING_TYPE', 'MEM.SLOW_RAM_DELAY', 'MEM.SLOW_RAM_MIRROR',
    'JOY.AUTOFIRE', 'JOY.AUTOFIRE_BURSTS', 'JOY.AUTOFIRE_BULLETS', 'JOY.AUTOFIRE_DELAY', 'SER.DEVICE',
    'AMIGA.WARP_MODE', 'AMIGA.WARP_BOOT', 'AMIGA.VSYNC', 'AMIGA.SPEED_BOOST', 'AMIGA.RUN_AHEAD',
    'CIA.IDLE_SLEEP', 'CIA.TODBUG', 'CIA.ECLOCK_SYNCING', 'DENISE.FRAME_SKIPPING', 'CLX_SPR_SPR', 'CLX_SPR_PLF', 'CLX_PLF_PLF',
    'DC.SPEED', 'DC.LOCK_DSKSYNC', 'DC.AUTO_DSKSYNC', 'DRIVE.MECHANICS', 'AGNUS.PTR_DROPS', 'KBD.ACCURACY', 'BLITTER.ACCURACY',
    'AUD.VOL0', 'AUD.VOL1', 'AUD.VOL2', 'AUD.VOL3', 'AUD.PAN0', 'AUD.PAN1', 'AUD.PAN2', 'AUD.PAN3', 'AUD.VOLL', 'AUD.VOLR',
    'AUD.SAMPLING_METHOD', 'AUD.ASR', 'AUD.BUFFER_SIZE', 'AUD.FILTER_TYPE', 'AUD.FASTPATH',
    'MON.PALETTE', 'MON.BRIGHTNESS', 'MON.CONTRAST', 'MON.SATURATION', 'MON.ZOOM', 'MON.HZOOM', 'MON.VZOOM',
    'MON.CENTER', 'MON.HCENTER', 'MON.VCENTER', 'MON.FLICKER_FIXER', 'MON.FLICKER_JITTER', 'VID.WHITE_NOISE',

    // Settings of a single drive or port, whose number comes last
    'DRIVE.CONNECT:0', 'DRIVE.CONNECT:1', 'DRIVE.CONNECT:2', 'DRIVE.CONNECT:3', 'DRIVE.TYPE:0', 'DRIVE.TYPE:1', 'DRIVE.TYPE:2', 'DRIVE.TYPE:3',
    'HDC.CONNECT:0', 'HDC.CONNECT:1', 'HDC.CONNECT:2', 'HDC.CONNECT:3', 'HDC.TYPE:0', 'HDC.TYPE:1', 'HDC.TYPE:2', 'HDC.TYPE:3',
    'JOY.TYPE:0', 'JOY.TYPE:1'] as const;
export type Option = typeof options[number];

// The place of the machine in the emulator's memory
const folder = '/machines/machine.rvm/';

const warpModes = { never: 1, always: 2 };
const warpLine = /^.*\bamiga set WARP_MODE\b.*$/m;

class Amiga {

    // The state of the machine, updated several times per second
    poweredOn = $state(false);
    paused = $state(false);
    warping = $state(false);
    powerLed = $state(0);
    mhz = $state(0);
    drives = $state([0, 1, 2, 3].map(emptyDrive));
    modifiedHardDrives = $state<number[]>([]);

    // The settings, updated after each change
    config = $state.raw({} as Record<Option, number>);
    rom = $state.raw<RomInfo | null>(null);
    ext = $state.raw<RomInfo | null>(null);

    // The state of the page
    loaded = $state(false);
    starting = $state(false);               // The machine is being set up
    saving = $state(false);                 // The disks are being saved
    media = $state.raw<Disk[]>([]);         // All disks that belong to the machine
    busy = $state(false);                   // A snapshot is being saved or restored
    restored = $state(false);               // The disks and settings come from a snapshot
    message = $state('');                   // Shown in the status bar for a moment
    silent = $state(false);                 // The browser still blocks the sound
    mouseCaptured = $state(false);
    ports = $state<[Device, Device]>(['mouse', 'keys']);
    error = $state('');

    private machine = $state.raw<Machine>();
    private kept = new Set<string>();       // The drives with a disk that is saved with the machine
    private core!: AmigaCore;
    private video!: Video;
    private canvas!: HTMLCanvasElement;
    private audio?: AudioContext;            // Shared by all machines
    private player?: Promise<AudioWorkletNode>;
    private script = '';                    // The setup script of the machine
    private original?: { config: string, roms: string };     // The settings that are stored in the machine
    private hardDriveMask = 0;
    private lastTick = 0;
    private pressed = new Set<string>();
    private ready: Promise<void> = Promise.resolve();
    private frame = 0;
    private timer = 0;
    private savedWarpLine = '';             // Set while the warp mode of the settings is overridden
    private viewport = '';                  // The numbers returned by getViewport()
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

        const [core, rom, ext, rvm] = await Promise.all([
            loadCore<AmigaCore>('amiga'), fetchBytes(aros.rom.path), fetchBytes(aros.ext.path), files?.then(unpackDisks)]);

        // The user has left the machine in the meantime
        if (session !== this.session) {
            core._closeEmulator();
            return;
        }

        this.core = core;
        this.check(core._launch());
        this.pass(rom, (ptr, size) => core._loadRom(ptr, size));
        this.pass(ext, (ptr, size) => core._loadExt(ptr, size));
        this.video = new Video(core, this.canvas);
        this.updateViewport();
        this.loaded = true;

        if (rvm) {

            // Save the disks the machine starts with, and everything that is put into an empty drive
            if (isWritable(this.machine!)) {
                this.script = new TextDecoder().decode(rvm.find((file) => file.path === scriptFile)?.data);
                this.kept = new Set(['df0', 'df1', 'df2', 'df3', 'hd0', 'hd1', 'hd2', 'hd3']);
            }

            // The names of the disks are only used for the files the user exports
            this.media = rvm.filter((file) => file.path.startsWith('media/')).map(({ path, data }) => ({ name: path.slice(6), data }));
            this.drives.forEach((drive, i) => drive.name = this.defaultName(i));

            for (const { path, data } of limitMemory(rvm)) {
                this.passText(folder + path, (name) => this.pass(data, (ptr, size) => core._writeFile(name, ptr, size)));
            }
            this.passText(folder.slice(0, -1), (path) => this.check(core._loadVm(path)));

        } else {

            // The ECS Agnus is needed for more than 512 KB of Chip RAM
            this.passText('AGNUS.REVISION', (ptr) => this.check(core._setOption(ptr, 2, -1)));
            this.check(core._setMemory(1024, 512, 0));
            this.check(core._connectDrive(1));
            this.updateSettings();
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
            this.core._closeEmulator();
        }
        this.core = this.video = undefined!;
        this.ready = Promise.resolve();

        this.poweredOn = this.paused = this.warping = this.loaded = this.starting = this.silent = this.mouseCaptured = false;
        this.powerLed = this.mhz = this.lastTick = this.hardDriveMask = 0;
        this.drives = [0, 1, 2, 3].map(emptyDrive);
        this.savedWarpLine = this.viewport = '';
        this.refreshRate = 0;
        this.frameTimes = [];
        this.media = [];
        this.modifiedHardDrives = [];
        this.kept.clear();
        this.script = '';
        this.original = undefined;
        this.rom = this.ext = null;
        this.saving = this.busy = this.restored = false;
        this.pending = undefined;
        this.showMessage('');
        this.machine = undefined;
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
        if (!ptr) throw new Error('There is not enough memory.');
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
        if (this.poweredOn && !this.pending || this.showsNoise) this.video.draw();
        if (!this.poweredOn && !this.starting) return;
        this.core._wakeUp();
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
    get showsNoise() { return this.loaded && !!this.machine && !this.poweredOn && !this.starting && !!this.config['VID.WHITE_NOISE']; }

    // Applies the settings that are not handled by the core
    private updateVideo() {

        const { config } = this;
        const [pal, left, top, right, bottom] = this.viewport.split(' ').map(Number);
        const viewport: Viewport = { pal: pal !== 0, left, top, right, bottom };
        this.video.jitter = config['MON.FLICKER_FIXER'] ? 0 : (config['MON.FLICKER_JITTER'] ?? 0) / 1000;
        this.video.setCutout(visibleArea({
            zoom: config['MON.ZOOM'] ?? 2, hZoom: config['MON.HZOOM'], vZoom: config['MON.VZOOM'],
            automatic: config['MON.CENTER'] !== 0, hCenter: config['MON.HCENTER'], vCenter: config['MON.VCENTER']
        }, viewport));
        this.video.draw(true);
    }

    private updateViewport() {
        const pos = this.core._getViewport() >> 2;
        const viewport = this.core.HEAP32.slice(pos, pos + 5).join(' ');
        if (viewport === this.viewport) return;
        this.viewport = viewport;
        this.updateVideo();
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
        this.paused = !!next();
        this.warping = !!next();
        this.powerLed = next();
        this.mhz = next();
        p += 3;
        const progress = next();
        if (this.starting && progress) {
            this.starting = false;
            if (progress < 0) this.error = this.core.UTF8ToString(this.core._getLoadError());

            // Switch the machine on again to find out why this has failed
            if (progress === 2) this.perform(() => this.check(this.core._run()));
            this.updateSettings();
            if (isWritable(this.machine!)) this.original = { config: this.exportConfig(), roms: this.romKey };
            if (this.pending) this.restoreSnapshot(this.pending);
        }
        const mask = next();
        if (mask !== this.hardDriveMask) {
            this.hardDriveMask = mask;
            this.modifiedHardDrives = [0, 1, 2, 3].filter((nr) => mask & 1 << nr);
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
        this.updateViewport();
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

    // Overrides the warp mode of the settings, or returns to it
    toggleWarp() {
        return this.perform(() => {
            if (this.starting) return;
            const configured = this.config['AMIGA.WARP_MODE'];
            if (this.savedWarpLine) {
                this.writeOption('AMIGA.WARP_MODE', configured);
                this.savedWarpLine = '';
            } else {
                this.savedWarpLine = this.exportConfig().match(warpLine)![0];
                this.writeOption('AMIGA.WARP_MODE', this.warping ? warpModes.never : warpModes.always);
            }
        });
    }

    //
    // Settings
    //

    private updateSettings() {
        const config = {} as Record<Option, number>;
        for (const option of options) config[option] = this.readOption(option);
        if (this.savedWarpLine) config['AMIGA.WARP_MODE'] = this.config['AMIGA.WARP_MODE'];
        this.config = config;
        [this.rom, this.ext] = [this.romInfo(false), this.romInfo(true)];
        this.updateVideo();
    }

    private readOption(option: Option) {
        const [name, id] = option.split(':');
        let value = 0;
        this.passText(name, (ptr) => value = this.core._getOption(ptr, Number(id ?? 0)));
        return value;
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
                    if (option === 'AMIGA.WARP_MODE') this.savedWarpLine = '';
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
            this.passText(name, (ptr) => result[option] = this.core._getDefault(ptr, Number(id ?? 0)));
        }
        return result;
    }

    // Turns the machine into one of the models (see ModelPreset)
    setModel(model: number) {
        return this.perform(async () => {

            const [, free, ...roms] = await Promise.all([this.keepRoms(), this.fetchRoms(aros), ...romLibrary.roms.map((info) =>
                romLibrary.read(info).then((data) => ({ info, data })))]);
            const { core } = this;
            if (!core) return;

            // Let the emulator choose from the ROMs of the user
            for (const { info, data } of roms) {
                this.passText(`/roms/${info.crc}.rom`, (path) => this.pass(data, (ptr, size) => core._writeFile(path, ptr, size)));
            }
            if (roms.length > 0) this.passText('/roms', (path) => this.check(core._scanRoms(path)));
            this.check(core._setModel(model));
            if (!this.romInfo(false)) this.loadRoms(free);
            this.updateSettings();
        });
    }

    private exportConfig() {
        const text = this.core.UTF8ToString(this.core._exportConfig());
        return this.savedWarpLine ? text.replace(warpLine, () => this.savedWarpLine) : text;
    }

    //
    // ROMs
    //

    private romInfo(ext: boolean): RomInfo | null {
        const [crc, title, revision, released, vendor, type] = this.core.UTF8ToString(this.core._getRomInfo(ext ? 1 : 0)).split('\n');
        if (!crc) return null;
        return { crc, title, revision, released, vendor, type, platform: 'AMIGA', ext: type === 'UNKNOWN' ? ext : type === 'AMIGA_EXTROM' };
    }

    private get romKey() { return `${this.rom?.crc} ${this.ext?.crc}`; }

    private readRom(ext: boolean) { return this.readFile((size) => this.core._exportRom(ext ? 1 : 0, size)); }

    // Adds the installed ROMs of the user to the library, because they are about to be replaced
    private async keepRoms() {
        if (!this.machine || this.machine.isShowcase) return;
        for (const info of [this.rom, this.ext]) {
            if (info && !isBundled(info.crc)) await romLibrary.add(info, this.readRom(info === this.ext));
        }
    }

    private async fetchRoms({ rom, ext }: BundledRom) {
        const [first, second] = await Promise.all([fetchBytes(rom.path), ext && fetchBytes(ext.path)]);
        return { rom: first, ext: second };
    }

    private loadRoms({ rom, ext }: { rom: Uint8Array, ext?: Uint8Array }) {
        this.pass(rom, (ptr, size) => this.core._loadRom(ptr, size));
        if (ext) this.pass(ext, (ptr, size) => this.core._loadExt(ptr, size));
    }

    // Installs one of the free ROMs
    installBundledRom(roms: BundledRom) {
        return this.perform(async () => {
            const [files] = await Promise.all([this.fetchRoms(roms), this.keepRoms()]);
            if (!this.core) return;
            this.loadRoms(files);
            this.updateSettings();
        });
    }

    // Installs a ROM of the user. Files are added to the library.
    installRom(source: File | RomInfo, ext: boolean) {
        return this.perform(async () => {

            const isFile = source instanceof File;
            if (isFile && source.size > maxRomSize) throw new Error(`${source.name} is not a ROM.`);
            const [data] = await Promise.all([isFile ? source.arrayBuffer().then((data) => new Uint8Array(data)) : romLibrary.read(source), this.keepRoms()]);
            const { core } = this;
            if (!core) return;

            this.pass(data, (ptr, size) => ext ? core._loadExt(ptr, size) : core._loadRom(ptr, size));
            this.updateSettings();
            const info = ext ? this.ext : this.rom;
            if (isFile && info && !isBundled(info.crc)) await romLibrary.add(info, this.readRom(ext));
        });
    }

    deleteRom(ext: boolean) {
        return this.perform(async () => {
            await this.keepRoms();
            if (!this.core) return;
            this.check(this.core._deleteRom(ext ? 1 : 0));
            this.updateSettings();
        });
    }

    //
    // Disks
    //

    async insertDisk(nr: number, disk: Disk) {

        let file: Disk;
        try { file = await unpack(disk.name, disk.data); } catch (e) {
            this.error = (e as Error).message;
            return;
        }
        return this.perform(() => {

            this.passText(file.name, (name) => this.pass(file.data, (ptr, size) => this.core._insertDisk(nr, name, ptr, size)));
            this.drives[nr].name = disk.name;
            this.diskChanged(nr);
        });
    }

    ejectDisk(nr: number) {
        return this.perform(() => {
            this.check(this.core._ejectDisk(nr));
            this.diskChanged(nr);
        });
    }

    // Don't replace the disk the machine starts with by a different one
    private diskChanged(nr: number) {
        if (drivesWithDisk(this.script).has(`df${nr}`)) this.kept.delete(`df${nr}`);
    }

    toggleWriteProtection(nr: number) {
        return this.perform(() => this.check(this.core._protectDisk(nr, this.drives[nr].protected ? 0 : 1)));
    }

    // Hands the disk over as a download
    exportDisk(nr: number) {
        return this.perform(() => {

            const data = this.readDisk(`df${nr}`);
            const name = this.drives[nr].name.replace(/\.[^.]*$/, '') || 'disk';
            saveFile(name + '.adf', new Blob([data], { type: 'application/octet-stream' }));
        });
    }

    // Returns the contents of a floppy disk or a hard drive
    private readDisk(drive: string) {
        const nr = Number(drive[2]);
        return this.readFile((size) => drive.startsWith('hd') ? this.core._exportHardDrive(nr, size) : this.core._exportDisk(nr, size));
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

    // Changes are only saved for the user's own machines
    get keepsChanges() { return !!this.machine && isWritable(this.machine); }
    get isReadOnly() { return !!this.machine && !isWritable(this.machine); }

    // The drives with modified disks
    get modified() {
        return [...this.drives.flatMap((drive, nr) => drive.hasDisk && drive.modified ? [`df${nr}`] : []),
                ...this.modifiedHardDrives.map((nr) => `hd${nr}`)];
    }

    // The modified disks that are saved when the machine is closed, and the ones that are lost
    get savable() { return this.modified.filter((drive) => this.kept.has(drive)); }
    get unsavable() { return this.modified.filter((drive) => !this.kept.has(drive)); }

    // The settings that have to be saved when the machine is closed
    private get settings() {
        const { original } = this;
        if (!original || !this.loaded) return { lines: [], romsChanged: false };
        return { lines: changedSettings(original.config, this.exportConfig()), romsChanged: this.romKey !== original.roms };
    }

    // Checks if there is something to save
    get isModified() {
        const { lines, romsChanged } = this.settings;
        return this.savable.length > 0 || lines.length > 0 || romsChanged;
    }

    // Writes the modified disks and settings into the library. Throws an exception if this fails.
    async save() {

        const { session, machine } = this;
        const running = this.poweredOn && !this.paused;
        this.saving = true;
        try {

            // Don't interrupt a write access
            for (let i = 0; i < 30 && this.drives.some((drive) => drive.writing); i++) await new Promise((r) => setTimeout(r, 100));
            if (session !== this.session) return;

            // Another tab may have changed the machine, so read the files again
            if (running) this.check(this.core._pause());
            this.updateStatus();
            const disks: ModifiedDisk[] = this.savable.map((drive) => ({ drive, data: this.readDisk(drive) }));
            const { lines, romsChanged } = this.settings;
            const { rom, ext } = this;
            const roms = romsChanged ? {
                rom: rom ? { crc: rom.crc, data: this.readRom(false) } : undefined,
                ext: ext ? { crc: ext.crc, data: this.readRom(true) } : undefined
            } : undefined;

            const { script, paths } = await library.describe(machine!, scriptFile);
            const first = storeSettings(script, paths, lines, roms);
            const second = storeDisks(first.script, paths, disks);

            // The script comes after the files it needs
            const files = [...first.files, ...second.files];
            if (second.script !== script) files.push({ path: scriptFile, data: encode(second.script) });
            await library.update(machine!, files, [...first.removed, ...second.removed]);
            if (session !== this.session) return;

            // From now on, only save what changes after this point
            for (const { drive } of disks) this.core._markAsSaved(Number(drive[2]), drive.startsWith('hd') ? 1 : 0);
            this.script = second.script;
            this.original = { config: this.exportConfig(), roms: this.romKey };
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

    private defaultName(nr: number) { return `${this.machine?.manifest.name ?? ''}${nr ? ` (Df${nr})` : ''}`; }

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
            const warpMode = this.readOption('AMIGA.WARP_MODE');
            if (this.savedWarpLine) this.writeOption('AMIGA.WARP_MODE', this.config['AMIGA.WARP_MODE']);
            try {
                this.check(core._takeSnapshot());
                if (!await this.snapshotDone()) return;
            } finally {
                if (session === this.session && this.savedWarpLine) this.writeOption('AMIGA.WARP_MODE', warpMode);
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

            // Remember which disks are inserted
            info.disks = Object.fromEntries(this.drives.flatMap(({ hasDisk, name }, i) =>
                hasDisk ? [[`df${i}`, { name, kept: this.kept.has(`df${i}`) }]] : []));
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
                this.identifyDisks(snapshot);
                this.showMessage('Snapshot restored');

            } finally {
                if (session === this.session) {
                    this.busy = false;
                    this.pending = undefined;
                }
            }
        });
    }

    // Finds out which of the restored disks belong to the workspace. Others must not replace them.
    private identifyDisks({ disks }: Snapshot) {
        const startDisks = drivesWithDisk(this.script);
        for (const [i, drive] of this.drives.entries()) {
            const id = `df${i}`, disk = disks?.[id];
            drive.name = disk?.name ?? this.defaultName(i);
            if (this.keepsChanges && (drive.hasDisk ? disk?.kept : !startDisks.has(id))) this.kept.add(id); else this.kept.delete(id);
        }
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
