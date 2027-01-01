import type { Core } from '../emulator/core';

// The functions that are only exported by the Atari 2600 (see bridge/atari.cpp)
export interface AtariCore extends Core {

    _getOption(name: number, id: number): number;
    _setOption(name: number, value: number, id: number): number;
    _getDefault(name: number, id: number): number;
    _exportConfig(): number;

    _attachCartridge(name: number, ptr: number, size: number): number;
    _detachCartridge(): number;
    _exportCartridge(size: number): number;
    _getCartridgeInfo(): number;

    _setSwitch(nr: number, value: number): void;
    _triggerJoystick(port: number, action: number): void;
    _movePaddle(port: number, paddle: number, delta: number): void;
    _pressPaddle(port: number, paddle: number, down: number): void;
    _pressKeypad(port: number, key: number, down: number): void;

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
    _getMemory(): number;
    _getBytes(start: number, rows: number, count: number, decimal: number): number;
    _getPia(): number;
    _getTia(): number;
    _toggleRegister(nr: number, watch: number): number;
    _forceRegister(nr: number, value: number): number;
    _drawWaveform(width: number, height: number, channel: number): number;
    _getEvents(): number;
    _getLogic(count: number): number;
    _getSymbols(): number;
    _getXray(): number;
    _getXrayTexture(): number;
    _getGuards(watch: number): number;
    _addGuard(watch: number, addr: number): number;
    _moveGuard(watch: number, nr: number, addr: number): number;
    _toggleGuard(watch: number, nr: number): number;
    _removeGuard(watch: number, nr: number): number;

    _getVideoTraits(): number;
    _getPalette(): number;
    _setRefreshRate(hz: number): void;
}
