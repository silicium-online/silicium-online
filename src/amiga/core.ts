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
