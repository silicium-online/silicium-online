import type { Core } from '../emulator/core';

// The functions that are only exported by the Amiga (see bridge/amiga.cpp)
export interface AmigaCore extends Core {

    _loadRom(ptr: number, size: number): number;
    _loadExt(ptr: number, size: number): number;
    _setMemory(chip: number, slow: number, fast: number): number;

    _getOption(name: number, id: number): number;
    _setOption(name: number, value: number, id: number): number;
    _getDefault(name: number, id: number): number;
    _setModel(model: number): number;
    _getModel(): number;
    _exportConfig(): number;
    _getRomInfo(ext: number): number;
    _deleteRom(ext: number): number;
    _exportRom(ext: number, size: number): number;
    _scanRoms(folder: number): number;

    _setInspecting(value: number): void;
    _setTracing(value: number): void;
    _step(kind: number): number;
    _isPaused(): number;
    _getBeam(): number;
    _setBeamTrap(enabled: number, line: number, cycle: number): void;
    _getCpu(): number;
    _getCode(start: number, count: number, numbers: number): number;
    _getTrace(numbers: number): number;
    _clearTrace(): void;
    _getMemory(source: number): number;
    _getBytes(source: number, start: number, rows: number, count: number, decimal: number): number;
    _getCia(nr: number): number;
    _getAgnus(): number;
    _getDenise(sprite: number): number;
    _getSpriteData(nr: number): number;
    _getPaula(): number;
    _getCopper(): number;
    _getCopperList(start: number, count: number, symbolic: number, numbers: number): number;
    _getBlitter(): number;
    _getPorts(): number;
    _readSerial(incoming: number): number;
    _getEvents(): number;
    _getLogic(count: number): number;
    _getSymbols(): number;
    _getXray(): number;
    _getXrayTexture(): number;
    _getGuards(list: number): number;
    _addGuard(list: number, addr: number): number;
    _moveGuard(list: number, nr: number, addr: number): number;
    _toggleGuard(list: number, nr: number): number;
    _removeGuard(list: number, nr: number): number;

    _getViewport(): number;
    _setRefreshRate(hz: number): void;

    _connectDrive(nr: number): number;
    _insertDisk(nr: number, name: number, ptr: number, size: number): number;
    _getInsertions(nr: number): number;
    _ejectDisk(nr: number): number;
    _protectDisk(nr: number, on: number): number;
    _exportDisk(nr: number, size: number): number;
    _exportHardDrive(nr: number, size: number): number;
    _markAsSaved(nr: number, hd: number): number;

    _key(code: number, down: number): void;
    _releaseKeys(): void;
    _getKeys(): number;
    _moveMouse(port: number, dx: number, dy: number): void;
    _triggerMouse(port: number, action: number): void;
    _triggerJoystick(port: number, action: number): void;
}
