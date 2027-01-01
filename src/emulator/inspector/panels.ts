// The inspector has two areas next to the screen: one below it and one to the right of it. Each one shows a panel.

import type { Snippet } from 'svelte';
import { preferences } from '../../preferences.svelte';
import type { Debugger } from './debugger';

export type Place = 'below' | 'beside';
export type PanelName = typeof preferences.inspector.below;

export type InspectorProps = {
    emulator: Debugger,
    panels: { text: string, value: PanelName }[],           // The ones the user can choose from
    panel: Snippet<[name: PanelName]>,
    onclose: () => void
};

const opposite = (place: Place): Place => place === 'below' ? 'beside' : 'below';

export const isOpen = (place: Place) => preferences.inspector.areas !== opposite(place);

// Without an area, the inspector is closed. The next time, it opens with the same one.
export function toggleArea(place: Place, onclose: () => void) {
    if (!isOpen(place)) preferences.set('inspector', { areas: 'both' });
    else if (isOpen(opposite(place))) preferences.set('inspector', { areas: opposite(place) });
    else onclose();
}

// Each panel exists once. If the other area has it, the two areas swap their panels.
export function choosePanel(place: Place, name: PanelName) {
    const { [place]: current, [opposite(place)]: other } = preferences.inspector;
    preferences.set('inspector', { [place]: name, ...name === other ? { [opposite(place)]: current } : {} });
}
