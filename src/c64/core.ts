import type { Core } from '../emulator/core';

// The functions that are only exported by the C64 (see bridge/c64.cpp)
export interface C64Core extends Core {

    _loadRom(ptr: number, size: number): number;

    _getOption(name: number, id: number): number;
    _setOption(name: number, value: number, id: number): number;

    _isPal(): number;
    _setRefreshRate(hz: number): void;

    _insertDisk(nr: number, name: number, ptr: number, size: number): number;
    _ejectDisk(nr: number): number;
    _toggleProtection(nr: number): number;
    _exportDisk(nr: number, size: number): number;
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
    _moveMouse(port: number, dx: number, dy: number): void;
    _triggerMouse(port: number, action: number): void;
    _triggerJoystick(port: number, action: number): void;
}
