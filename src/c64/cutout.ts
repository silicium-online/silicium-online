// Computes which part of the emulator's picture is visible (see SiC64Renderer.cpp)

import type { Cutout } from '../emulator/video';

// The values are given in thousandths
export type Monitor = { hZoom: number, vZoom: number, hCenter: number, vCenter: number };

const place = (start: number, length: number, size: number, center: number) =>
    size <= length ? start + center * (length - size) : start - 0.5 * (size - length);

// The whole texture, including the blanking areas
export const fullArea = (width: number, height: number): Cutout => ({ x: 0, y: 0, w: width, h: height });

export function visibleArea({ hZoom, vZoom, hCenter, vCenter }: Monitor, pal: boolean): Cutout {

    // Everything except for the blanking areas
    const max: Cutout = { x: 104, y: 16, w: 383, h: pal ? 283 : 233 };
    const w = (1 - hZoom / 1000) * max.w;
    const h = (1 - vZoom / 1000) * max.h;
    return { x: place(max.x, max.w, w, hCenter / 1000), y: place(max.y, max.h, h, vCenter / 1000), w, h };
}
