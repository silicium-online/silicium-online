// While the inspector is open, the window is divided into cells. Each one shows a panel. The screen is one, too.

import { createContext, type Snippet } from 'svelte';
import { preferences, type PanelName } from '../../preferences.svelte';
import type { Debugger } from './debugger';

export type InspectorProps = {
    emulator: Debugger,
    panels: { text: string, value: PanelName }[],           // The ones of this emulator
    panel: Snippet<[name: PanelName]>,
    onclose: () => void
};

// Hands the inspector over to the panels
export const [useInspector, provideInspector] = createContext<() => InspectorProps>();

// The panels on the screen. Each layout remembers its own ones.
export const openPanels = () => preferences.inspector[preferences.inspector.layout];

// Shows a panel in a cell. Each one exists once, so if it is open already, the other cell becomes empty.
export function choosePanel(cell: number, name: PanelName) {
    const panels = openPanels().map((panel, i) => i === cell ? name : panel === name ? 'none' : panel);
    preferences.set('inspector', { [preferences.inspector.layout]: panels });
}
