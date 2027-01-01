import type { AtariCore } from './core';

// Returns the 128 colors the TIA can produce with the current settings
export function readPalette(core: AtariCore) {
    const start = core._getPalette();
    return Array.from({ length: 128 }, (_, i) => `rgb(${core.HEAPU8.subarray(start + 4 * i, start + 4 * i + 3).join(' ')})`);
}
