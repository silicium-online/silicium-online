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

    _getVideoTraits(): number;
    _getPalette(): number;
    _setRefreshRate(hz: number): void;
}
