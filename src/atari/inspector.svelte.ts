// The data of the inspectors (see Si2600InspectorController.cpp and the controllers of the panels). It is only read while an
// inspector is open.

import { coreFormat } from '../emulator/inspector/numbers';
import { readEvents } from '../emulator/inspector/events';
import { noValues, times, Values } from '../emulator/inspector/values';
import type { Position } from '../emulator/inspector/debugger';
import type { Overlay } from '../emulator/video';
import type { AtariCore } from './core';
import { readPalette } from './palette';

export type Instruction = { address: number, breakpoint: number, cells: string[] };     // 0 = no breakpoint, 1 = enabled, 2 = disabled
export type Recorded = { address: number, cells: string[] };
export type Guard = { address: number, enabled: boolean };

// The number of disassembled instructions
const windowSize = 256;

// The CPU can access 8 KB
export const memorySize = 0x2000;

type Panel = 'registers' | 'cpu' | 'trace' | 'memory' | 'pia' | 'tia' | 'events' | 'logic' | 'xray';  // The ones that need data of their own

const noCpu = () => ({ pc0: -1, pc: 0, sp: 0, a: 0, x: 0, y: 0, flags: 0, irq: 0, nmi: 0, rdy: false, jammed: false, isBusy: false });

// The order of the values is the one of getPia, getTia, and the other functions in bridge/atari.cpp
const readPia = ({ next }: Values) => ({
    ports: times(2, () => ({ register: next(), direction: next(), external: next(), port: next() })),
    timer: next(), counter: next(), interval: next(), enabled: next(), pending: next()
});

const readTia = ({ next, list }: Values) => ({
    registers: list(64),
    guards: times(64, () => { const bits = next(); return { locked: !!(bits & 1), watched: !!(bits & 2) }; }),
    poly4: list(2), poly5: list(2),
    bufferLevel: Math.round(next() * 100), underflows: next(), overflows: next()
});

// The number of color clock cycles shown by the logic analyzer, which are 170 CPU cycles
const sampleCount = 510;

// Ordered as in LogicAnalyzerSample. The register is the one the CPU writes to, or negative.
const readSample = ({ next, flag, list }: Values) => ({
    frame: next(), line: next(), cycle: next(), clock: next(), reads: flag(), isReady: flag(), address: next(), data: next(),
    register: next(), channel: next(), values: list(4), symbol: ''
});
export type Sample = ReturnType<typeof readSample>;

const readLogic = (values: Values) => ({
    isConnected: values.flag(), probes: values.list(4), addresses: values.list(4),
    samples: times(values.next(), () => readSample(values))
});

const toHex = (color: number) => '#' + [color, color >> 8, color >> 16].map((value) => (value & 0xFF).toString(16).padStart(2, '0')).join('');
const fromHex = (color: string) => [5, 3, 1].reduce((result, i) => result << 8 | parseInt(color.slice(i, i + 2), 16), 0);

const readXray = ({ next, flag }: Values) => ({
    mode: next(), overlay: flag(), style: next(), opacity: next(), layers: next(), channels: times(9, flag), colors: times(9, () => toHex(next()))
});

// What the memory panel shows
class Memory {
    address = $state(0);                            // Of the first visible row
    jumps = $state(0);                              // Counted up whenever the list has to scroll to the address
    bank = $state(0);                               // The visible part of the cartridge
    blocks = $state.raw(Array<number>(64).fill(0)); // The types of the blocks, which consist of 128 bytes
    rows = $state.raw<{ address: number, numbers: string, text: string }[]>([]);
    bytesPerRow = 8;
    rowCount = 0;
}

export class Inspector {

    beam = $state.raw({ frame: 0, line: 0, cycle: 0 });
    trap = $state.raw({ enabled: false, line: 100, cycle: 68 });
    cpu = $state.raw(noCpu());
    code = $state.raw<Instruction[]>([]);
    trace = $state.raw<Recorded[]>([]);
    breakpoints = $state.raw<Guard[]>([]);
    watchpoints = $state.raw<Guard[]>([]);

    // The instruction the list should show. Replaced whenever the list has to scroll.
    target = $state.raw({ address: -1, atTop: false });

    memory = new Memory();
    pia = $state.raw(readPia(noValues(13)));
    tia = $state.raw(readTia(noValues(135)));
    palette = $state.raw(Array<string>(128).fill('black'));
    events = $state.raw(readEvents([[]]));
    logic = $state.raw(readLogic(noValues(10)));
    xray = $state.raw(readXray(noValues(23)));
    showsSymbols = $state(false);           // The logic analyzer shows names instead of addresses
    zoomedOut = $state(false);              // The screen includes the blanking areas
    waveformSource = $state(0);             // 0 = the sound channels, 1 = the audio output

    private watched = new Map<Panel, number>();             // How many panels need the data
    private isXrayOff = false;
    private core?: AtariCore;
    private paused = false;
    private lastUpdate = 0;
    private start = 0;                      // The address of the first disassembled instruction
    private lastPc = -1;
    private texts = new Map<string, string>();

    open(core: AtariCore) {
        this.core = core;
        core._setInspecting(1);
        core._setTracing(1);
        this.refresh();
    }

    close() {
        if (this.core) this.setOption('LA.CONNECT', 0);
        this.core?._setInspecting(0);
        this.core?._setTracing(0);
        this.reset();
    }

    // The emulator is gone
    reset() {
        this.core = undefined;
        this.lastPc = -1;
        this.texts.clear();
    }

    // Called when a panel is opened. Returns the function to be called when it is closed.
    watch(panel: Panel) {
        this.watched.set(panel, (this.watched.get(panel) ?? 0) + 1);
        this.refresh();
        return () => {
            this.watched.set(panel, this.watched.get(panel)! - 1);
            if (panel === 'logic' && this.core) this.setOption('LA.CONNECT', 0);
        };
    }

    private isWatched(panel: Panel) { return !!this.watched.get(panel); }

    // Called once per screen refresh
    update(now: number, paused: boolean) {
        if (!this.core || paused === this.paused && now - this.lastUpdate < 250) return;
        this.paused = paused;
        this.lastUpdate = now;
        this.refresh();
    }

    refresh() {
        const { core } = this;
        if (!core) return;

        let p = core._getBeam() >> 3;
        const next = () => core.HEAPF64[p++];
        this.beam = { frame: next(), line: next(), cycle: next() };
        const state = next();
        if (state < 0) { if (this.trap.enabled) this.trap = { ...this.trap, enabled: false }; }
        else this.trap = { enabled: !!state, line: next(), cycle: next() };

        if (this.isWatched('registers') || this.isWatched('cpu')) this.refreshCpu(core);
        if (this.isWatched('memory')) this.refreshMemory(core);
        const values = (ptr: number, size: number) => new Values(core.HEAPF64.subarray(ptr >> 3, (ptr >> 3) + size));
        if (this.isWatched('pia')) this.pia = readPia(values(core._getPia(), 13));
        if (this.isWatched('tia')) {
            this.tia = readTia(values(core._getTia(), 135));
            const palette = readPalette(core);
            if (palette.join() !== this.palette.join()) this.palette = palette;
        }
        this.xray = readXray(values(core._getXray(), 23));

        // The XRay panel starts with the first mode, unless the user has switched it off
        if (this.isWatched('xray') && !this.xray.mode && !this.isXrayOff) {
            this.setOption('XRAY.MODE', 1);
            this.xray = readXray(values(core._getXray(), 23));
        }

        if (this.isWatched('logic')) this.refreshLogic(core);
        if (this.isWatched('events')) {
            const events = this.read('events', core._getEvents());
            if (events?.length) this.events = readEvents(events);
        }
        if (this.isWatched('trace')) {
            const trace = this.read('trace', core._getTrace(coreFormat()));
            if (trace) this.trace = trace.map(([address, ...cells]) => ({ address: Number(address), cells }));
        }
        for (const [i, name] of (['breakpoints', 'watchpoints'] as const).entries()) {
            const guards = this.read(name, core._getGuards(i));
            if (guards) this[name] = guards.map(([address, enabled]) => ({ address: Number(address), enabled: enabled === '1' }));
        }
    }

    // Draws the waveform of one of the two sound channels, or the one of the left or right output
    waveform(channel: number, width: number, height: number) {
        const { core } = this;
        if (!core || width <= 0 || height <= 0) return;
        const ptr = core._drawWaveform(width, height, this.waveformSource ? channel : channel + 2);
        return new ImageData(new Uint8ClampedArray(core.HEAPU8.subarray(ptr, ptr + 4 * width * height)), width, height);
    }

    toggleLock(register: number) { this.change((core) => core._toggleRegister(register, 0)); }
    toggleWatch(register: number) { this.change((core) => core._toggleRegister(register, 1)); }

    // Changes a color register and protects it. Bit 0 is unused.
    setColor(register: number, color: number) { this.change((core) => core._forceRegister(register, color << 1)); }

    // The signals are only recorded while the panel is open
    private refreshLogic(core: AtariCore) {
        const ptr = core._getLogic(sampleCount) >> 3;
        const logic = readLogic(new Values(core.HEAPF64.subarray(ptr)));
        if (!logic.isConnected) this.setOption('LA.CONNECT', 1);
        if (this.showsSymbols) {
            const symbols = core.UTF8ToString(core._getSymbols()).split('\n');
            logic.samples.forEach((sample, i) => sample.symbol = symbols[i]);
        }
        this.logic = logic;
    }

    // Connects a channel of the logic analyzer with a signal (see Probe), or with an address
    connect(channel: number, probe: number, address?: number) {
        this.change(() => {
            if (address !== undefined) this.setOption(`LA.ADDR${channel}`, address);
            this.setOption(`LA.PROBE${channel}`, probe);
        });
    }

    showSymbols(showsSymbols: boolean) {
        this.showsSymbols = showsSymbols;
        this.refresh();
    }

    setXray(values: { mode?: number, overlay?: boolean, style?: number, opacity?: number, layers?: number }) {
        if (values.mode !== undefined) this.isXrayOff = !values.mode;
        const names = { mode: 'XRAY.MODE', overlay: 'XRAY.OVERLAY', style: 'XRAY.OVERLAY_STYLE', opacity: 'XRAY.OVERLAY_OPACITY', layers: 'XRAY.CUT_LAYERS' };
        this.change(() => { for (const [name, value] of Object.entries(values)) this.setOption(names[name as keyof typeof names], Number(value)); });
    }

    setXrayChannel(nr: number, value: boolean) { this.change(() => this.setOption(`XRAY.CHANNEL${nr}`, value ? 1 : 0)); }
    setXrayColor(nr: number, color: string) { this.change(() => this.setOption(`XRAY.COLOR${nr}`, fromHex(color))); }

    // Draws the picture of the XRay view
    xrayImage() {
        const { core } = this;
        if (!core) return;
        const width = core._texWidth(), lines = core.HEAP32[(core._getVideoTraits() >> 2) + 3];
        const ptr = core._getXrayTexture();
        return new ImageData(new Uint8ClampedArray(core.HEAPU8.subarray(ptr, ptr + 4 * width * lines)), width, lines);
    }

    // What is blended into the screen. Both settings only have an effect while the inspector is open.
    get overlay(): Overlay | undefined {
        const { core, xray: { mode, overlay, style, opacity } } = this;
        return core && mode && overlay ? { pixels: () => core._getXrayTexture(), style, opacity: opacity / 255 } : undefined;
    }

    get zoomsOut() { return !!this.core && this.zoomedOut; }

    private setOption(name: string, value: number) {
        const core = this.core!, size = name.length + 1, ptr = core._malloc(size);
        core.stringToUTF8(name, ptr, size);
        core._setOption(ptr, value, -1);
        core._free(ptr);
    }

    private refreshCpu(core: AtariCore) {

        let p = core._getCpu() >> 3;
        const next = () => core.HEAPF64[p++];
        this.cpu = {
            pc0: next(), pc: next(), sp: next(), a: next(), x: next(), y: next(), flags: next(),
            irq: next(), nmi: next(), rdy: !!next(), jammed: !!next(), isBusy: !!next()
        };

        // Follow the program, but leave the list alone if the user looks at something else in the meantime
        const { pc0 } = this.cpu;
        this.readCode();
        if (pc0 !== this.lastPc) {
            this.lastPc = pc0;
            if (!this.code.some(({ address }) => address === pc0)) {
                this.start = pc0;
                this.readCode();
            }
            this.target = { address: pc0, atTop: false };
        }
    }

    private refreshMemory(core: AtariCore) {

        const { memory } = this;
        const ptr = core._getMemory() >> 3;
        const [bank, ...blocks] = core.HEAPF64.subarray(ptr, ptr + 65);
        memory.bank = bank;
        if (blocks.join() !== memory.blocks.join()) memory.blocks = blocks;

        const { address, bytesPerRow, rowCount } = memory;
        const rows = this.read('memory', core._getBytes(address, rowCount, bytesPerRow, coreFormat() >= 2 ? 1 : 0), `${address},${bytesPerRow}:`);
        if (rows) memory.rows = rows.map(([numbers, text], i) => ({ address: address + i * bytesPerRow, numbers: numbers.trim(), text }));
    }

    private changeMemory(values: Partial<Memory>) {
        Object.assign(this.memory, values);
        if (this.core) this.refreshMemory(this.core);
    }

    scrollMemory(address: number) { this.changeMemory({ address }); }

    // Rows start at a multiple of their length
    resizeMemory(bytesPerRow: number, rowCount: number) {
        this.changeMemory({ bytesPerRow, rowCount, address: this.memory.address - this.memory.address % bytesPerRow });
    }

    // The CPU ignores the upper address lines
    goToMemory(address: number) {
        address %= memorySize;
        this.changeMemory({ address: address - address % this.memory.bytesPerRow, jumps: this.memory.jumps + 1 });
    }

    private readCode() {
        const code = this.read('code', this.core!._getCode(this.start, windowSize, coreFormat()));
        if (code) this.code = code.map(([address, breakpoint, ...cells]) => ({ address: Number(address), breakpoint: Number(breakpoint), cells }));
    }

    // Splits a table into its cells. Returns nothing if it hasn't changed.
    private read(name: string, ptr: number, key = '') {
        const text = this.core!.UTF8ToString(ptr);
        if (key + text === this.texts.get(name)) return;
        this.texts.set(name, key + text);
        return text.split('\n').slice(0, -1).map((line) => line.split('\x1f'));
    }

    // Shows the instructions at an address
    goTo(address: number) {
        this.start = address;
        if (this.core) this.readCode();
        this.target = { address, atTop: true };
    }

    // Calls a function of the core. Invalid input, such as an address that is already in use, is ignored.
    private change(fn: (core: AtariCore) => unknown) {
        if (!this.core) return;
        fn(this.core);
        this.refresh();
    }

    setTrap(values: Partial<Position & { enabled: boolean }>) {
        const trap = { ...this.trap, ...values };
        this.change((core) => core._setBeamTrap(trap.enabled ? 1 : 0, trap.line, trap.cycle));
    }

    clearTrace() { this.change((core) => core._clearTrace()); }

    // The first list contains the breakpoints, the second one the watchpoints
    add(list: 0 | 1, address: number) { this.change((core) => core._addGuard(list, address)); }
    move(list: 0 | 1, nr: number, address: number) { this.change((core) => core._moveGuard(list, nr, address)); }
    toggle(list: 0 | 1, nr: number) { this.change((core) => core._toggleGuard(list, nr)); }
    remove(list: 0 | 1, nr: number) { this.change((core) => core._removeGuard(list, nr)); }

    // Sets a breakpoint, or disables or enables it
    cycleBreakpoint(address: number) {
        const nr = this.breakpoints.findIndex((guard) => guard.address === address);
        if (nr < 0) this.add(0, address); else this.toggle(0, nr);
    }

    toggleBreakpoint(address: number) {
        const nr = this.breakpoints.findIndex((guard) => guard.address === address);
        if (nr < 0) this.add(0, address); else this.remove(0, nr);
    }
}
