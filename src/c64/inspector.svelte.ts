// The data of the inspectors (see SiC64InspectorController.cpp and the controllers of the panels). It is only read while an
// inspector is open.

import { coreFormat } from '../emulator/inspector/numbers';
import type { Position } from '../emulator/inspector/debugger';
import type { C64Core } from './core';

export type Instruction = { address: number, breakpoint: number, cells: string[] };     // 0 = no breakpoint, 1 = enabled, 2 = disabled
export type Recorded = { address: number, cells: string[] };
export type Guard = { address: number, enabled: boolean };

// The number of disassembled instructions
const windowSize = 256;

type Panel = 'cpu' | 'trace' | 'memory';           // The ones that need data of their own

const noCpu = () => ({
    pc0: -1, pc: 0, sp: 0, a: 0, x: 0, y: 0, port: 0, direction: 0, flags: 0, irq: 0, nmi: 0, rdy: false, jammed: false, isBusy: false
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
        return () => { this.watched.delete(panel); };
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
        if (this.watched.has('trace')) {
            const trace = this.read('trace', core._getTrace(coreFormat()));
            if (trace) this.trace = trace.map(([address, ...cells]) => ({ address: Number(address), cells }));
        }
        for (const [i, name] of (['breakpoints', 'watchpoints'] as const).entries()) {
            const guards = this.read(name, core._getGuards(i));
            if (guards) this[name] = guards.map(([address, enabled]) => ({ address: Number(address), enabled: enabled === '1' }));
        }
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
