// While the inspector is open, the window is divided into cells. Each one shows a panel. The screen is one, too.

import { createContext, type Snippet } from 'svelte';
import { preferences, type PanelName } from '../../preferences.svelte';
import type { Debugger } from './debugger';

export type InspectorProps = {
    emulator: Debugger,
    arrangement: 'amigaPanels' | 'c64Panels' | 'atariPanels',   // Each emulator remembers its own panels
    panels: { text: string, value: PanelName }[],           // The ones of this emulator
    panel: Snippet<[name: PanelName]>,
    onclose: () => void
};

// Hands the inspector over to the panels
export const [useInspector, provideInspector] = createContext<() => InspectorProps>();

// The panels on the screen. Each layout remembers its own ones.
export const openPanels = ({ arrangement }: InspectorProps) => preferences[arrangement][preferences.inspector.layout];

// Shows a panel in a cell. Each one exists once, so the menus only offer the ones that aren't open. Empty cells may occur several times.
export function choosePanel(inspector: InspectorProps, cell: number, name: PanelName) {
    const panels = openPanels(inspector).map((panel, i) => i === cell ? name : panel);
    preferences.set(inspector.arrangement, { [preferences.inspector.layout]: panels });
}
