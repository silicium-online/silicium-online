// Computes which part of the emulator's picture is visible (see Si2600Renderer.cpp)

import type { Cutout } from '../emulator/video';

// The values are given in thousandths
export type Monitor = { hZoom: number, vZoom: number, hCenter: number, vCenter: number };

const place = (start: number, length: number, size: number, center: number) =>
    size <= length ? start + center * (length - size) : start - 0.5 * (size - length);

// The visible lines depend on the game
export function visibleArea({ hZoom, vZoom, hCenter, vCenter }: Monitor, firstLine: number, lines: number): Cutout {

    // The 160 visible texels, and 16 black ones on each side
    const max: Cutout = { x: 18, y: firstLine, w: 192, h: lines };
    const w = (1 - hZoom / 1000) * max.w;
    const h = (1 - vZoom / 1000) * max.h;
    return { x: place(max.x, max.w, w, hCenter / 1000), y: place(max.y, max.h, h, vCenter / 1000), w, h };
}
