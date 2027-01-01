// While the inspector is open, the window is divided into cells. Each one shows a panel, and one of them is the screen.

import { createContext, type Snippet } from 'svelte';
import { preferences, type PanelName } from '../../preferences.svelte';
import type { Debugger } from './debugger';

export type InspectorProps = {
    emulator: Debugger,
    panels: { text: string, value: PanelName }[],           // The ones the user can choose from, without the screen
    panel: Snippet<[name: PanelName]>,
    onclose: () => void
};

// Hands the inspector over to the panels
export const [useInspector, provideInspector] = createContext<() => InspectorProps>();

// The panels on the screen. Each layout remembers its own ones.
export const openPanels = () => preferences.inspector[preferences.inspector.layout];

// Replaces a panel. Each one exists once, so if the new one is open already, the two change places.
export function choosePanel(current: PanelName, name: PanelName) {
    const swap = (panel: PanelName) => panel === current ? name : panel === name ? current : panel;
    preferences.set('inspector', { [preferences.inspector.layout]: openPanels().map(swap) });
}
