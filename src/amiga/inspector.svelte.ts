// The data of the inspectors (see SiAmInspectorController.cpp and the controllers of the panels). It is only read while an
// inspector is open.

import { coreFormat } from '../emulator/inspector/numbers';
import { readEvents } from '../emulator/inspector/events';
import { noValues, times, Values } from '../emulator/inspector/values';
import type { Position } from '../emulator/inspector/debugger';
import type { Overlay } from '../emulator/video';
import type { AmigaCore } from './core';

export type Instruction = { address: number, breakpoint: number, words: string, text: string };     // 0 = no breakpoint, 1 = enabled, 2 = disabled
export type CopperInstruction = { address: number, breakpoint: number, illegal: boolean, text: string };
export type Recorded = { address: number, flags: string, text: string };
export type Guard = { address: number, enabled: boolean };

// The number of disassembled instructions
const windowSize = 256;

// The list of the memory panel contains one megabyte. Browsers can't handle a list that contains all 16.
export const sectionSize = 0x100000;

// The panels that need data of their own
type Panel = 'registers' | 'cpu' | 'trace' | 'memory' | 'cia' | 'agnus' | 'denise' | 'colors' | 'sprites' | 'paula' | 'copper' | 'blitter' | 'minterms' | 'ports' | 'events' | 'logic' | 'xray';

// The order of the values is the one of getCpu, getCia, and the other functions in bridge/amiga.cpp
const readCpu = ({ next, flag, list }: Values) => ({
    pc0: next(), d: list(8), a: list(8), usp: next(), isp: next(), msp: next(), vbr: next(), ird: next(), irc: next(), sr: next(),
    ipl: next(), fc: next(), sfc: next(), dfc: next(), cacr: next(), caar: next(), halted: flag()
});

const readCia = ({ next, flag }: Values) => ({
    ports: times(2, () => ({ port: next(), register: next(), direction: next() })),
    timers: times(2, () => ({ count: next(), latch: next(), running: flag(), toggle: flag(), output: flag(), oneShot: flag() })),
    mask: next(), control: next(), interrupts: flag(), time: next(), latch: next(), alarm: next(), alarmEnabled: flag(),
    shift: next(), data: next(), idleCycles: next(), activity: Math.round(next() * 100)
});

const readAgnus = ({ next, flag, list }: Values) => ({
    vpos: next(), hpos: next(), dmacon: next(), bplcon0: next(), fmode: next(), diwhigh: next(), ddfstrt: next(), ddfstop: next(), diwstrt: next(), diwstop: next(),
    bitplaneModulos: list(2), blitterModulos: list(4), bltcon0: next(),
    bitplanes: list(8), sprites: list(8), blitter: list(4), audio: list(4), audioLatches: list(4), copper: next(), disk: next(),
    slowdown: flag(), bitplaneCount: next()
});

const readDenise = ({ next, flag, list }: Values) => ({
    bplcon: list(5), bitplaneCount: next(), diwstrt: next(), diwstop: next(), diwhigh: next(),
    left: next(), right: next(), top: next(), bottom: next(), clxdat: next(), clxcon: next(), clxcon2: next(),
    colors: list(128), registers: list(32), sprites: times(8, () => ({ registers: list(4), armed: flag() })),
    sprite: { x: next(), top: next(), bottom: next(), attached: flag(), colors: list(3) }
});

const readPaula = ({ next, list }: Values) => ({
    enabled: next(), requested: next(), adkcon: next(), drive: next(), diskState: next(), dsklen: next(), dskbytr: next(), dsksync: next(),
    fifoCount: next(), fifo: list(6), channels: times(4, () => ({ registers: list(4), state: next() }))
});

const readCopper = ({ next, flag, list }: Values) => ({
    pc: next(), locations: list(2), instructions: list(2), danger: flag(), lists: times(2, () => ({ start: next(), end: next() }))
});

const readBlitter = ({ next, flag }: Values) => ({
    bltcon0: next(), bltcon1: next(), shiftA: next(), shiftB: next(),
    a: { hold: next(), old: next(), new: next() }, b: { hold: next(), old: next(), new: next() }, c: next(), d: next(),
    firstMask: next(), lastMask: next(), barrelA: { input: next(), output: next() }, barrelB: { input: next(), output: next() }, fill: { input: next(), output: next() },
    busy: flag(), zero: flag(), firstWord: flag(), lastWord: flag()
});

const readPorts = ({ next, flag, list }: Values) => ({
    potgo: next(), potgor: next(), control: times(2, () => ({ joydat: next(), potdat: next(), m0v: flag(), m1v: flag(), m0h: flag(), m1h: flag() })),
    serper: next(), baudRate: next(), receive: list(2), transmit: list(2), lines: times(7, flag)
});

// The number of DMA cycles shown by the logic analyzer, which is a bit more than a line
export const sampleCount = 256;

// Ordered as in LogicAnalyzerSample
const readSample = ({ next, list }: Values) => ({
    frame: next(), line: next(), cycle: next(), owner: next(), address: next(), data: next(), values: list(4), symbol: ''
});
export type Sample = ReturnType<typeof readSample>;

const readLogic = (values: Values) => ({
    isConnected: values.flag(), probes: values.list(4), addresses: values.list(4),
    samples: times(values.next(), () => readSample(values))
});

const readXray = ({ next, flag, color }: Values) => ({
    mode: next(), overlay: flag(), style: next(), opacity: next(), channels: times(8, flag), layers: next(), colors: times(10, color)
});

// Converts a color register, which has four bits per channel
export const toCss = (value: number) => '#' + (value & 0xFFF).toString(16).padStart(3, '0').replace(/./g, '$&$&');

// What the memory panel shows
class Memory {
    source = $state(0);                             // 0 = the memory the CPU can see, 1 = the one Agnus can see
    address = $state(0);                            // Of the first visible row
    jumps = $state(0);                              // Counted up whenever the list has to scroll to the address
    banks = $state.raw(Array<number>(256).fill(0));
    sizes = $state.raw(Array<number>(6).fill(0));   // Chip Ram, Slow Ram, Fast Ram, Rom, Wom, and the extension Rom in KB
    rows = $state.raw<{ address: number, numbers: string, text: string }[]>([]);
    bytesPerRow = 8;
    rowCount = 0;
}

export class Inspector {

    beam = $state.raw({ frame: 0, line: 0, cycle: 0 });
    trap = $state.raw({ enabled: false, line: 100, cycle: 1 });
    cpu = $state.raw(readCpu(noValues(31)));
    code = $state.raw<Instruction[]>([]);
    trace = $state.raw<Recorded[]>([]);
    breakpoints = $state.raw<Guard[]>([]);
    watchpoints = $state.raw<Guard[]>([]);
    memory = new Memory();
    cia = $state.raw(readCia(noValues(29)));
    agnus = $state.raw(readAgnus(noValues(49)));
    denise = $state.raw(readDenise(noValues(223)));
    spriteData = $state.raw(new Uint32Array());     // The lines of the selected sprite. Each one consists of both data registers.
    paula = $state.raw(readPaula(noValues(35)));
    copper = $state.raw(readCopper(noValues(10)));
    copperList = $state.raw<CopperInstruction[]>([]);
    copperBreakpoints = $state.raw<Guard[]>([]);
    copperTarget = $state.raw({ address: -1 });     // The instruction the Copper list should show (see target)
    selectedCopperList = $state(0);
    symbolic = $state(true);                        // Copper instructions are shown as text instead of numbers
    extraRows = $state([0, 0]);                     // The number of instructions shown behind the end of the Copper lists
    blitter = $state.raw(readBlitter(noValues(24)));
    ports = $state.raw(readPorts(noValues(27)));
    serial = $state(['', '']);                      // The text that was sent and received
    events = $state.raw(readEvents([[]]));
    logic = $state.raw(readLogic(noValues(10)));
    xray = $state.raw(readXray(noValues(23)));
    showsSymbols = $state(false);                   // The logic analyzer shows names instead of addresses
    zoomedOut = $state(false);                      // The screen includes the blanking areas
    selectedCia = $state(0);
    selectedSprite = $state(0);

    // The instruction the list should show. Replaced whenever the list has to scroll.
    target = $state.raw({ address: -1, atTop: false });

    private watched = new Set<Panel>();
    private isXrayOff = false;
    private core?: AmigaCore;
    private paused = false;
    private lastUpdate = 0;
    private start = 0;                      // The address of the first disassembled instruction
    private lastPc = -1;
    private lastCopperPc = -1;
    private texts = new Map<string, string>();

    open(core: AmigaCore) {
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

        if (this.watched.has('registers') || this.watched.has('cpu')) this.refreshCpu(core);
        if (this.watched.has('memory')) this.refreshMemory(core);
        const values = (ptr: number, size: number) => new Values(core.HEAPF64.subarray(ptr >> 3, (ptr >> 3) + size));
        if (this.watched.has('cia')) this.cia = readCia(values(core._getCia(this.selectedCia), 29));
        if (this.watched.has('agnus')) this.agnus = readAgnus(values(core._getAgnus(), 49));
        if (['denise', 'colors', 'sprites'].some((panel) => this.watched.has(panel as Panel))) this.denise = readDenise(values(core._getDenise(this.selectedSprite), 223));
        if (this.watched.has('sprites')) this.refreshSprite(core);
        if (this.watched.has('paula')) this.paula = readPaula(values(core._getPaula(), 35));
        if (this.watched.has('copper')) {
            this.copper = readCopper(values(core._getCopper(), 10));
            this.refreshCopperList(core);
        }
        if (this.watched.has('blitter') || this.watched.has('minterms')) this.blitter = readBlitter(values(core._getBlitter(), 24));
        if (this.watched.has('ports')) {
            this.ports = readPorts(values(core._getPorts(), 27));
            this.refreshSerial(core);
        }
        this.xray = readXray(values(core._getXray(), 23));

        // The XRay panel starts with the first mode, unless the user has switched it off
        if (this.watched.has('xray') && !this.xray.mode && !this.isXrayOff) {
            this.setOption('XRAY.MODE', 1);
            this.xray = readXray(values(core._getXray(), 23));
        }

        if (this.watched.has('logic')) this.refreshLogic(core);
        if (this.watched.has('events')) {
            const events = this.read('events', core._getEvents());
            if (events?.length) this.events = readEvents(events);
        }
        if (this.watched.has('trace')) {
            const trace = this.read('trace', core._getTrace(this.numbers));
            if (trace) this.trace = trace.map(([address, flags, text]) => ({ address: parseInt(address, 16), flags, text }));
        }
        for (const [i, name] of (['breakpoints', 'watchpoints', 'copperBreakpoints'] as const).entries()) {
            const guards = this.read(name, core._getGuards(i));
            if (guards) this[name] = guards.map(([address, enabled]) => ({ address: Number(address), enabled: enabled === '1' }));
        }
    }

    // Selects a chip, a sprite, or a Copper list
    select(values: Partial<Pick<Inspector, 'selectedCia' | 'selectedSprite' | 'selectedCopperList' | 'symbolic'>>) {
        Object.assign(this, values);
        this.refresh();
    }

    // The picture is only replaced if it has changed
    private refreshSprite(core: AmigaCore) {
        const ptr = core._getSpriteData(this.selectedSprite) >> 2;
        const lines = core.HEAP32[ptr];
        const data = new Uint32Array(core.HEAP32.slice(ptr + 1, ptr + 1 + lines));
        if (data.join() !== this.spriteData.join()) this.spriteData = data;
    }

    private refreshCopperList(core: AmigaCore) {

        const { pc, lists } = this.copper;
        const { start } = lists[this.selectedCopperList];
        const list = this.read('copper', core._getCopperList(start, this.copperLength + this.extraRows[this.selectedCopperList], this.symbolic ? 1 : 0, this.numbers));
        if (list) this.copperList = list.map(([address, breakpoint, illegal, text]) => ({ address: Number(address), breakpoint: Number(breakpoint), illegal: illegal === '1', text }));

        // Follow the Copper while the machine is paused. Otherwise, the list would scroll all the time.
        if (this.paused && pc !== this.lastCopperPc) this.copperTarget = { address: pc };
        this.lastCopperPc = this.paused ? pc : -1;
    }

    // The number of instructions in the selected Copper list
    get copperLength() {
        const { start, end } = this.copper.lists[this.selectedCopperList];
        return Math.min(Math.max(0, (end - start) / 4), 500);
    }

    addCopperRows(count: number) {
        const nr = this.selectedCopperList;
        this.extraRows[nr] = Math.max(0, this.extraRows[nr] + count);
        this.refresh();
    }

    // The list that contains the current instruction
    get currentCopperList() { return this.copper.lists.findIndex(({ start, end }) => this.copper.pc >= start && this.copper.pc < end); }

    goToCopperPc() {
        const list = this.currentCopperList;
        if (list < 0) return;
        const address = this.copper.pc;
        this.select({ selectedCopperList: list });
        this.copperTarget = { address };
    }

    // The core only returns the new characters
    private refreshSerial(core: AmigaCore) {
        for (const i of [0, 1]) {
            const text = core.UTF8ToString(core._readSerial(i));
            if (!text) continue;
            const all = this.serial[i] + text;
            this.serial[i] = all.length > 8192 ? '...\n' + all.slice(-8000) : all;
        }
    }

    // The signals are only recorded while the panel is open
    private refreshLogic(core: AmigaCore) {
        const ptr = core._getLogic(sampleCount) >> 3;
        const logic = readLogic(new Values(core.HEAPF64.subarray(ptr)));
        if (!logic.isConnected) this.setOption('LA.CONNECT', 1);
        if (this.showsSymbols) {
            for (const [i, symbol] of core.UTF8ToString(core._getSymbols()).split('\n').slice(0, -1).entries()) logic.samples[i].symbol = symbol;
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
        const names = { mode: 'XRAY.MODE', overlay: 'XRAY.OVERLAY', style: 'XRAY.OVERLAY_STYLE', opacity: 'XRAY.OVERLAY_OPACITY', layers: 'HIDDEN_LAYERS' };
        this.change(() => { for (const [name, value] of Object.entries(values)) this.setOption(names[name as keyof typeof names], Number(value)); });
    }

    setXrayChannel(nr: number, value: boolean) { this.change(() => this.setOption(`XRAY.DMA_CHANNEL${nr}`, value ? 1 : 0)); }

    // The core stores the colors in RGBA format
    setXrayColor(nr: number, color: string) { this.change(() => this.setOption(`XRAY.COLOR${nr}`, parseInt(color.slice(1) + '00', 16))); }

    // Draws the picture of the XRay view. Four texels become a pixel, which is black if all of them are. Otherwise, narrow lines
    // would get lost when the browser shrinks the picture.
    xrayImage() {
        const { core } = this;
        if (!core) return;
        const width = core._texWidth() / 4, height = core._texHeight();
        const image = new ImageData(width, height), pixels = new Uint32Array(image.data.buffer);
        core._lockTexture();
        const texels = new Uint32Array(core.HEAPU8.buffer, core._getXrayTexture(), 4 * pixels.length);
        const isLit = (texel: number) => (texel & 0xFFFFFF) !== 0;
        for (let i = 0, pos = 0; i < pixels.length; i++, pos += 4) {
            let nr = pos;
            while (nr < pos + 3 && !isLit(texels[nr])) nr++;
            pixels[i] = texels[nr];
        }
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

    // The core doesn't distinguish padded numbers (0 = hexadecimal, 1 = decimal)
    private get numbers() { return coreFormat() >= 2 ? 1 : 0; }

    private refreshCpu(core: AmigaCore) {

        const ptr = core._getCpu() >> 3;
        this.cpu = readCpu(new Values(core.HEAPF64.subarray(ptr, ptr + 31)));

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

    private refreshMemory(core: AmigaCore) {

        const { memory } = this;
        const ptr = core._getMemory(memory.source) >> 3;
        const values = core.HEAPF64.slice(ptr, ptr + 262);
        const key = values.join();
        if (key !== this.texts.get('banks')) {
            this.texts.set('banks', key);
            memory.banks = [...values.slice(0, 256)];
            memory.sizes = [...values.slice(256)];
        }

        // The list ends with the section
        const { source, address, bytesPerRow } = memory;
        const rowCount = Math.min(memory.rowCount, (sectionSize - address % sectionSize) / bytesPerRow);
        const rows = this.read('memory', core._getBytes(source, address, rowCount, bytesPerRow, this.numbers), `${address},${bytesPerRow}:`);
        if (rows) memory.rows = rows.map(([numbers, text], i) => ({ address: address + i * bytesPerRow, numbers, text }));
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
        const code = this.read('code', this.core!._getCode(this.start, windowSize, this.numbers));
        if (code) this.code = code.map(([address, breakpoint, words, text]) => ({ address: Number(address), breakpoint: Number(breakpoint), words, text }));
    }

    // Splits a table into its cells. Returns nothing if it hasn't changed.
    private read(name: string, ptr: number, key = '') {
        const text = this.core!.UTF8ToString(ptr);
        if (key + text === this.texts.get(name)) return;
        this.texts.set(name, key + text);
        return text.split('\n').slice(0, -1).map((line) => line.split('\x1f'));
    }

    // Shows the instructions at an address, which is always even
    goTo(address: number) {
        this.start = address - address % 2;
        if (this.core) this.readCode();
        this.target = { address: this.start, atTop: true };
    }

    // Calls a function of the core. Invalid input, such as an address that is already in use, is ignored.
    private change(fn: (core: AmigaCore) => unknown) {
        if (!this.core) return;
        fn(this.core);
        this.refresh();
    }

    setTrap(values: Partial<Position & { enabled: boolean }>) {
        const trap = { ...this.trap, ...values };
        this.change((core) => core._setBeamTrap(trap.enabled ? 1 : 0, trap.line, trap.cycle));
    }

    clearTrace() { this.change((core) => core._clearTrace()); }

    // The lists are the breakpoints and the watchpoints of the CPU, and the breakpoints of the Copper
    add(list: 0 | 1 | 2, address: number) { this.change((core) => core._addGuard(list, address)); }
    move(list: 0 | 1 | 2, nr: number, address: number) { this.change((core) => core._moveGuard(list, nr, address)); }
    toggle(list: 0 | 1 | 2, nr: number) { this.change((core) => core._toggleGuard(list, nr)); }
    remove(list: 0 | 1 | 2, nr: number) { this.change((core) => core._removeGuard(list, nr)); }

    // Sets a breakpoint, or disables or enables it
    cycleBreakpoint(address: number, list: 0 | 2 = 0) {
        const nr = this.find(address, list);
        if (nr < 0) this.add(list, address); else this.toggle(list, nr);
    }

    toggleBreakpoint(address: number, list: 0 | 2 = 0) {
        const nr = this.find(address, list);
        if (nr < 0) this.add(list, address); else this.remove(list, nr);
    }

    private find(address: number, list: 0 | 2) {
        return (list ? this.copperBreakpoints : this.breakpoints).findIndex((guard) => guard.address === address);
    }
}
