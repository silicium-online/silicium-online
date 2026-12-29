// Computes which part of the emulator's picture is visible (see SiAmRenderer.cpp)

import type { Cutout } from '../emulator/video';

// The part of the picture that is used by the running program
export type Viewport = { pal: boolean, left: number, top: number, right: number, bottom: number };

// The values are given in thousandths. The zoom is 0 = custom, 1 = narrow, 2 = wide, or 3 = extreme.
export type Monitor = { zoom: number, hZoom: number, vZoom: number, automatic: boolean, hCenter: number, vCenter: number };

// Everything except for the blanking areas
const largest = (pal: boolean): Cutout => pal ? { x: 144, y: 26, w: 1672, h: 286 } : { x: 144, y: 20, w: 1672, h: 242 };

// The width of a texel relative to its height on a TV
const pixelRatio = (pal: boolean) => pal ? 7375000 / 28375160 : 6136364 / 28636360;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function visibleArea(monitor: Monitor, { pal, left, top, right, bottom }: Viewport): Cutout {

    const max = largest(pal);
    const { zoom } = monitor;
    const vZoom = [monitor.vZoom / 1000, 0.27, 0.032, 0][zoom];
    const hZoom = zoom === 0 ? monitor.hZoom / 1000 : 0;
    const h = max.h * (1 - 0.2 * vZoom);

    // The presets show as much as a TV does, so all pixels have the right shape
    const w = zoom === 1 || zoom === 2 ? Math.min(max.w, h * 4 / 3 / pixelRatio(pal)) : max.w * (1 - 0.2 * hZoom);

    let x = max.x + monitor.hCenter / 1000 * (max.w - w);
    let y = max.y + monitor.vCenter / 1000 * (max.h - h);

    // The used area is unknown until the first picture has been drawn
    if (monitor.automatic) {
        const known = right > left && bottom > top;
        const [x1, x2] = known ? [Math.max(left, max.x), Math.min(right, max.x + max.w)] : [max.x, max.x + max.w];
        const [y1, y2] = known ? [Math.max(top, max.y), Math.min(bottom, max.y + max.h)] : [max.y, max.y + max.h];
        x = clamp((x1 + x2 - w) / 2, max.x, max.x + max.w - w);
        y = clamp((y1 + y2 - h) / 2, max.y, max.y + max.h - h);
    }
    return { x, y, w, h };
}
