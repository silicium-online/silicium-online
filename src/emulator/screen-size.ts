import { preferences } from '../preferences.svelte';

// Computes how large the screen is inside an area. It has a ratio of 4:3, unless it is stretched. If it is cropped, it is larger than the area.
export function screenSize(areaWidth: number, areaHeight: number): [width: number, height: number] {
    const { resizing } = preferences.appearance;
    if (resizing === 'stretch') return [areaWidth, areaHeight];
    const width = Math.floor((resizing === 'crop' ? Math.max : Math.min)(areaWidth, areaHeight * 4 / 3));
    return [width, Math.floor(width * 3 / 4)];
}
