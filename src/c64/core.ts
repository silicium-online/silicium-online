import type { Core } from '../emulator/core';

// The functions that are only exported by the C64 (see bridge/c64.cpp)
export interface C64Core extends Core {


    _getOption(name: number, id: number): number;
    _setOption(name: number, value: number, id: number): number;
    _getDefault(name: number, id: number): number;
    _setModel(model: number): number;
    _getModel(): number;
    _exportConfig(): number;

    _loadRom(ptr: number, size: number): number;            // Returns the type (see roms.ts), or 0
    _installOpenRoms(): number;
    _deleteRom(type: number): number;
    _getRomInfo(type: number): number;
    _exportRom(type: number, size: number): number;

    _isPal(): number;
    _setRefreshRate(hz: number): void;

    _insertDisk(nr: number, name: number, ptr: number, size: number): number;
    _getInsertions(nr: number): number;
    _ejectDisk(nr: number): number;
    _toggleProtection(nr: number): number;
    _exportCartridge(size: number): number;
    _exportTape(size: number): number;
    _exportDisk(nr: number, g64: number, size: number): number;
    _markAsSaved(nr: number): number;
    _attachCartridge(name: number, ptr: number, size: number): number;
    _detachCartridge(): number;
    _insertTape(name: number, ptr: number, size: number): number;
    _ejectTape(): number;
    _rewindTape(): number;
    _playTape(): number;
    _stopTape(): number;
    _flash(name: number, ptr: number, size: number): number;

    _key(code: number, down: number): void;
    _pressCharacter(code: number): number;
    _typeKey(code: number): void;
    _typeText(text: number): void;
    _releaseKeys(): void;
    _getKeys(): number;
    _moveMouse(port: number, dx: number, dy: number): void;
    _triggerMouse(port: number, action: number): void;
    _triggerJoystick(port: number, action: number): void;

    _setInspecting(value: number): void;
    _setTracing(value: number): void;
    _step(kind: number): number;
    _isPaused(): number;
    _getBeam(): number;
    _setBeamTrap(enabled: number, line: number, cycle: number): number;
    _getCpu(): number;
    _getCode(start: number, count: number, numbers: number): number;
    _getTrace(numbers: number): number;
    _clearTrace(): void;
    _getCia(nr: number): number;
    _getVicii(sprite: number): number;
    _getSid(nr: number): number;
    _drawWaveform(width: number, height: number, nr: number): number;
    _getEvents(): number;
    _getLogic(count: number): number;
    _getSymbols(): number;
    _getXray(): number;
    _getXrayTexture(): number;
    _getMemory(source: number): number;
    _getBytes(memory: number, start: number, rows: number, count: number, decimal: number): number;
    _getGuards(watch: number): number;
    _addGuard(watch: number, addr: number): number;
    _moveGuard(watch: number, nr: number, addr: number): number;
    _toggleGuard(watch: number, nr: number): number;
    _removeGuard(watch: number, nr: number): number;
}
