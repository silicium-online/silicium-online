// The data of the inspectors (see SiC64InspectorController.cpp and the controllers of the panels). It is only read while an
// inspector is open.

import { coreFormat } from '../emulator/inspector/numbers';
import type { Position } from '../emulator/inspector/debugger';
import type { Overlay } from '../emulator/video';
import type { C64Core } from './core';

export type Instruction = { address: number, breakpoint: number, cells: string[] };     // 0 = no breakpoint, 1 = enabled, 2 = disabled
export type Recorded = { address: number, cells: string[] };
export type Guard = { address: number, enabled: boolean };

// The number of disassembled instructions
const windowSize = 256;

type Panel = 'cpu' | 'trace' | 'memory' | 'cia' | 'vic' | 'sid' | 'events' | 'logic';           // The ones that need data of their own

const noCpu = () => ({
    pc0: -1, pc: 0, sp: 0, a: 0, x: 0, y: 0, port: 0, direction: 0, flags: 0, irq: 0, nmi: 0, rdy: false, jammed: false, isBusy: false
});

// The values of the chips arrive as a list (see getCia, getVicii, and getSid in bridge/c64.cpp)
class Values {
    private pos = 0;
    constructor(private readonly values: Float64Array) { }
    next = () => this.values[this.pos++];
    flag = () => !!this.next();
    list = (count: number) => Array.from({ length: count }, this.next);
    color = () => '#' + this.next().toString(16).padStart(6, '0');
}

const noValues = (size: number) => new Values(new Float64Array(size));

const times = <T>(count: number, read: () => T) => Array.from({ length: count }, read);

const readCia = ({ next, flag, list }: Values) => ({
    ports: times(2, () => ({ port: next(), register: next(), direction: next() })),
    timers: times(2, () => ({ count: next(), latch: next(), running: flag(), toggle: flag(), output: flag(), oneShot: flag() })),
    mask: next(), control: next(), interrupts: flag(), time: list(4), alarm: list(4), alarmEnabled: flag(),
    shift: next(), data: next(), idleCycles: next(), activity: Math.round(next() * 100)
});

// Ordered as in ScreenGeometry and DisplayMode
const sizes = ['25 rows, 40 cols', '25 rows, 38 cols', '24 rows, 40 cols', '24 rows, 38 cols'];
const modes = ['Standard Text', 'Multicolor Text', 'Standard Bitmap', 'Multicolor Bitmap', 'Extended BG Color', 'Invalid Text', 'Invalid Bitmap', 'Invalid Bitmap'];

const readVicii = ({ next, flag, color }: Values) => ({
    x: next(), y: next(), vc: next(), vcBase: next(), rc: next(), vmli: next(),
    control1: next(), control2: next(), scrollX: next(), scrollY: next(),
    den: flag(), badLine: flag(), displayState: flag(), vblank: flag(), hFlop: flag(), vFlop: flag(),
    size: sizes[next()] ?? '', mode: modes[next()] ?? '', colors: times(5, color),
    memorySelect: next(), ultimax: flag(), bank: next(), screen: next(), characters: next(), rasterline: next(), mask: next(), requests: next(),
    lightpenX: next(), lightpenY: next(), lightpenLine: flag(), lightpenTriggered: flag(),
    sprite: {
        x: next(), y: next(), enabled: flag(), expandX: flag(), expandY: flag(), priority: flag(), multicolor: flag(),
        hitsSprite: flag(), hitsBackground: flag(), colors: times(3, color)
    }
});

const readSid = ({ next, flag, list }: Values) => ({
    voices: times(3, () => ({ frequency: next(), pulseWidth: next(), waveform: next(), envelope: list(4), gate: flag(), test: flag(), sync: flag(), ring: flag() })),
    volume: next(), potX: next(), potY: next(), cutoff: next(), resonance: next(), filterType: next(), filteredVoices: next(),
    bufferLevel: Math.round(next() * 100), underflows: next(), overflows: next()
});

// The state of an event slot. Only pending events have a trigger.
export type Event = { slot: string, name: string, trigger?: { clock: string, frame: number, line: number, cycle: number, due: number } };

const readEvents = ([clocks, ...slots]: string[][]) => ({
    clocks,
    slots: slots.map(([slot, name, clock, ...rest]): Event => {
        const [frame, line, cycle, due] = rest.map(Number);
        return { slot, name, trigger: clock ? { clock, frame, line, cycle, due } : undefined };
    })
});

// The number of CPU cycles shown by the logic analyzer, which is a bit more than four lines
export const sampleCount = 256;

// Ordered as in LogicAnalyzerSample. There are two clock phases. The owner of the bus is 0 = none, 1 = CPU, and 2 = VICII.
const readSample = ({ next, flag, list }: Values) => ({
    frame: next(), line: next(), cycle: next(), clock: next(), reads: flag(), isAvailable: flag(),
    phases: times(2, () => ({ address: next(), data: next(), owner: next(), access: next(), symbol: '' })),
    values: list(4)
});
export type Sample = ReturnType<typeof readSample>;

const readLogic = (values: Values) => ({
    isConnected: values.flag(), probes: values.list(4), addresses: values.list(4),
    samples: times(values.next(), () => readSample(values))
});

const toHex = (color: number) => '#' + [color, color >> 8, color >> 16].map((value) => (value & 0xFF).toString(16).padStart(2, '0')).join('');
const fromHex = (color: string) => [5, 3, 1].reduce((result, i) => result << 8 | parseInt(color.slice(i, i + 2), 16), 0);

const readXray = ({ next, flag }: Values) => ({
    mode: next(), overlay: flag(), style: next(), opacity: next(), channels: times(6, flag), layers: next(), colors: times(11, () => toHex(next()))
});

// What the memory panel shows
class Memory {
    source = $state(0);                             // The memory the CPU can see (see getMemory in bridge/c64.cpp)
    address = $state(0);                            // Of the first visible row
    jumps = $state(0);                              // Counted up whenever the list has to scroll to the address
    lines = $state.raw(Array<boolean>(5).fill(false));
    banks = $state.raw(Array<number>(16).fill(0));
    rows = $state.raw<{ address: number, numbers: string, text: string }[]>([]);
    bytesPerRow = 8;
    rowCount = 0;
}

export class Inspector {

    beam = $state.raw({ frame: 0, line: 0, cycle: 0 });
    trap = $state.raw({ enabled: false, line: 100, cycle: 1 });
    cpu = $state.raw(noCpu());
    code = $state.raw<Instruction[]>([]);
    trace = $state.raw<Recorded[]>([]);
    breakpoints = $state.raw<Guard[]>([]);
    watchpoints = $state.raw<Guard[]>([]);

    // The instruction the list should show. Replaced whenever the list has to scroll.
    target = $state.raw({ address: -1, atTop: false });

    memory = new Memory();
    cia = $state.raw(readCia(noValues(34)));
    vic = $state.raw(readVicii(noValues(47)));
    sid = $state.raw(readSid(noValues(43)));
    events = $state.raw(readEvents([[]]));
    logic = $state.raw(readLogic(noValues(10)));
    xray = $state.raw(readXray(noValues(22)));
    showsSymbols = $state(false);           // The logic analyzer shows names instead of addresses
    zoomedOut = $state(false);              // The screen includes the blanking areas
    selectedCia = $state(0);
    selectedSprite = $state(0);
    selectedSid = $state(0);
    waveformSource = $state(0);             // 0 = the audio output, 1 = the selected SID

    private watched = new Set<Panel>();
    private core?: C64Core;
    private paused = false;
    private lastUpdate = 0;
    private start = 0;                      // The address of the first disassembled instruction
    private lastPc = -1;
    private texts = new Map<string, string>();

    open(core: C64Core) {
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
        this.watched.add(panel);
        this.refresh();
        return () => {
            this.watched.delete(panel);
            if (panel === 'logic' && this.core) this.setOption('LA.CONNECT', 0);
        };
    }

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

        if (this.watched.has('cpu')) this.refreshCpu(core);
        if (this.watched.has('memory')) this.refreshMemory(core);
        const values = (ptr: number, size: number) => new Values(core.HEAPF64.subarray(ptr >> 3, (ptr >> 3) + size));
        if (this.watched.has('cia')) this.cia = readCia(values(core._getCia(this.selectedCia), 34));
        if (this.watched.has('vic')) this.vic = readVicii(values(core._getVicii(this.selectedSprite), 47));
        if (this.watched.has('sid')) this.sid = readSid(values(core._getSid(this.selectedSid), 43));
        this.xray = readXray(values(core._getXray(), 22));
        if (this.watched.has('logic')) this.refreshLogic(core);
        if (this.watched.has('events')) {
            const events = this.read('events', core._getEvents());
            if (events?.length) this.events = readEvents(events);
        }
        if (this.watched.has('trace')) {
            const trace = this.read('trace', core._getTrace(coreFormat()));
            if (trace) this.trace = trace.map(([address, ...cells]) => ({ address: Number(address), cells }));
        }
        for (const [i, name] of (['breakpoints', 'watchpoints'] as const).entries()) {
            const guards = this.read(name, core._getGuards(i));
            if (guards) this[name] = guards.map(([address, enabled]) => ({ address: Number(address), enabled: enabled === '1' }));
        }
    }

    // Selects a chip or a sprite
    select(values: Partial<Pick<Inspector, 'selectedCia' | 'selectedSprite' | 'selectedSid'>>) {
        Object.assign(this, values);
        this.refresh();
    }

    waveform(width: number, height: number) {
        const { core } = this;
        if (!core || width <= 0 || height <= 0) return;
        const ptr = core._drawWaveform(width, height, this.waveformSource ? this.selectedSid : -1);
        return new ImageData(new Uint8ClampedArray(core.HEAPU8.subarray(ptr, ptr + 4 * width * height)), width, height);
    }

    // The signals are only recorded while the panel is open
    private refreshLogic(core: C64Core) {
        const ptr = core._getLogic(sampleCount) >> 3;
        const logic = readLogic(new Values(core.HEAPF64.subarray(ptr)));
        if (!logic.isConnected) this.setOption('LA.CONNECT', 1);
        if (this.showsSymbols) {
            for (const [i, line] of core.UTF8ToString(core._getSymbols()).split('\n').slice(0, -1).entries()) {
                line.split('\x1f').forEach((symbol, phase) => logic.samples[i].phases[phase].symbol = symbol);
            }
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
        const names = { mode: 'XRAY.MODE', overlay: 'XRAY.OVERLAY', style: 'XRAY.OVERLAY_STYLE', opacity: 'XRAY.OVERLAY_OPACITY', layers: 'VICII.CUT_LAYERS' };
        this.change(() => { for (const [name, value] of Object.entries(values)) this.setOption(names[name as keyof typeof names], Number(value)); });
    }

    setXrayChannel(nr: number, value: boolean) { this.change(() => this.setOption(`XRAY.DMA_CHANNEL${nr}`, value ? 1 : 0)); }
    setXrayColor(nr: number, color: string) { this.change(() => this.setOption(`XRAY.COLOR${nr}`, fromHex(color))); }

    // Draws the picture of the XRay view
    xrayImage() {
        const { core } = this;
        if (!core) return;
        const width = core._texWidth(), height = core._texHeight();
        core._lockTexture();
        const ptr = core._getXrayTexture();
        const image = new ImageData(new Uint8ClampedArray(core.HEAPU8.subarray(ptr, ptr + 4 * width * height)), width, height);
        core._unlockTexture();
        return image;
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

    private refreshCpu(core: C64Core) {

        let p = core._getCpu() >> 3;
        const next = () => core.HEAPF64[p++];
        this.cpu = {
            pc0: next(), pc: next(), sp: next(), a: next(), x: next(), y: next(), port: next(), direction: next(), flags: next(),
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

    private refreshMemory(core: C64Core) {

        const { memory } = this;
        const ptr = core._getMemory(memory.source);
        const values = core.HEAPF64.slice(ptr >> 3, (ptr >> 3) + 21);
        const key = values.join();
        if (key !== this.texts.get('banks')) {
            this.texts.set('banks', key);
            memory.lines = [...values.slice(0, 5)].map(Boolean);
            memory.banks = [...values.slice(5)];
        }

        const { address, bytesPerRow, rowCount } = memory;
        const isDecimal = coreFormat() >= 2;
        const rows = this.read('memory', core._getBytes(ptr, address, rowCount, bytesPerRow, isDecimal ? 1 : 0), `${address},${bytesPerRow}:`);
        if (rows) memory.rows = rows.map(([numbers, text], i) => ({ address: address + i * bytesPerRow, numbers: numbers.trim(), text }));
    }

    private changeMemory(values: Partial<Memory>) {
        Object.assign(this.memory, values);
        if (this.core) this.refreshMemory(this.core);
    }

    inspectMemory(source: number) { this.changeMemory({ source }); }
    scrollMemory(address: number) { this.changeMemory({ address }); }

    // Rows start at a multiple of their length
    resizeMemory(bytesPerRow: number, rowCount: number) {
        this.changeMemory({ bytesPerRow, rowCount, address: this.memory.address - this.memory.address % bytesPerRow });
    }

    goToMemory(address: number) {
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
    private change(fn: (core: C64Core) => unknown) {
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
