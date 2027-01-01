// The settings of the hub (see Preferences.h). They are stored by the browser and apply to all machines.

// A key of the keyboard. It is identified by its position. The label is empty if the user has not recorded the key. The
// additional buttons of a CD32 pad have no key by default. Their code is empty then.
export type Key = { code: string, label: string };
export type StickAction = 'up' | 'down' | 'left' | 'right' | 'fire';
export type PadButton = 'blue' | 'green' | 'yellow' | 'rewind' | 'forward' | 'play';       // The additional buttons of a CD32 pad
export type KeySet = 'keys' | 'keys2';

type KeyRule = { codes: readonly string[] };
const keySet = (...codes: string[]): KeyRule => ({ codes: [...codes, '', '', '', '', '', ''] });       // The order of 'keyActions'

// The panels of the inspector (see emulator/inspector/panels.ts)
export type PanelName = 'screen' | 'registers' | 'cpu' | 'trace' | 'breakpoints' | 'memory' | 'cia' | 'vic' | 'sid' | 'agnus' | 'denise' | 'colors' | 'sprites' | 'paula' | 'copper' | 'blitter' | 'minterms' | 'ports' | 'pia' | 'tia' | 'objects' | 'signals' | 'audio' | 'events' | 'logic' | 'xray' | 'none';
type PanelRule = { panels: readonly PanelName[], names: readonly PanelName[] };

// The open panels in each layout, row by row. If one of the two columns is split, they are listed column by column.
const arrangements = (...names: PanelName[]) => ({
    grid: { panels: ['screen', 'registers', 'memory', 'cpu'], names } as PanelRule,
    splitLeft: { panels: ['screen', 'registers', 'cpu'], names } as PanelRule,
    splitRight: { panels: ['screen', 'registers', 'cpu'], names } as PanelRule,
    columns: { panels: ['screen', 'cpu'], names } as PanelRule,
    rows: { panels: ['screen', 'cpu'], names } as PanelRule
});

// The allowed values of each setting. The first one is the default. Numbers have a range.
const settings = {
    general: {
        sortMode: ['platform-name', 'platform-created', 'platform-modified', 'name', 'created', 'modified'],
        showcases: ['show', 'hide'],
        maxSnapshots: { value: 8, min: 1, max: 999 },
        fullStorage: ['ask', 'delete'],             // What happens to the oldest snapshot if there are too many
        hibernation: ['none', 'snapshot']           // What is saved in addition to the disks and settings when a machine is closed
    },
    appearance: {
        colorTheme: ['default', 'solaris'],
        colorScheme: ['system', 'light', 'dark'],
        font: ['system', 'classic', 'futuristic'],
        resizing: ['letterbox', 'stretch', 'crop'],
        statusBar: ['windows', 'always', 'never'],
        controls: ['compact', 'standard'],
        toolbar: ['large', 'small']
    },
    emulator: {
        c64Model: ['PAL', 'PAL_OLD', 'PAL_II'],
        c64Rom: ['native', 'openroms'],
        amigaModel: ['A500', 'A1000', 'A2000', 'A500P', 'A600', 'A1200', 'A3000', 'A4000'],
        amigaRom: ['native', 'aros', 'kickslopstart', 'diag'],
        atariModel: ['AUTO', 'NTSC', 'PAL', 'SECAM']
    },
    controls: {
        mouseSensitivity: { value: 100, min: 50, max: 150 },        // Percent
        keys: keySet('ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'),
        keys2: keySet('KeyW', 'KeyZ', 'KeyA', 'KeyS', 'KeyD'),
        c64KeyMap: ['symbolic', 'positional']
    },

    // Not a part of the settings window. Changed with the controls of an inspector.
    inspector: {
        layout: ['grid', 'splitLeft', 'splitRight', 'columns', 'rows'],
        splitX: { value: 500, min: 50, max: 950 },                  // The positions of the dividers in 1/1000
        splitY: { value: 500, min: 50, max: 950 },
        format: ['hex0', 'hex', 'dec0', 'dec']
    },
    amigaPanels: arrangements('screen', 'registers', 'cpu', 'trace', 'breakpoints', 'memory', 'cia', 'agnus', 'denise', 'colors', 'sprites', 'paula', 'copper', 'blitter', 'minterms', 'ports', 'events', 'logic', 'xray', 'none'),
    c64Panels: arrangements('screen', 'registers', 'cpu', 'trace', 'breakpoints', 'memory', 'cia', 'vic', 'sid', 'events', 'logic', 'xray', 'none'),
    atariPanels: arrangements('screen', 'registers', 'cpu', 'trace', 'breakpoints', 'memory', 'pia', 'tia', 'objects', 'signals', 'audio', 'events', 'logic', 'xray', 'none')
} as const;

type Settings = typeof settings;
export type Group = keyof Settings;
type Values<G extends Group> = { -readonly [K in keyof Settings[G]]: Settings[G][K] extends readonly (infer T)[] ? T : Settings[G][K] extends KeyRule ? Key[] : Settings[G][K] extends PanelRule ? PanelName[] : number };

const storageKey = 'preferences';

function readStorage(): Record<string, Record<string, unknown> | undefined> {
    try { return JSON.parse(localStorage.getItem(storageKey) ?? '{}') ?? {}; } catch { return {}; }
}

// Without access to the storage, or if the text is damaged, the defaults are used
function isReadable() {
    try {
        JSON.parse(localStorage.getItem(storageKey) ?? '{}');
        return true;
    } catch (e) {
        console.warn(e);
        return false;
    }
}

const loadWarning = () => isReadable() ? '' : "Your settings can't be loaded.";

type Range = { value: number, min: number, max: number };
type Rule = readonly string[] | Range | KeyRule | PanelRule;

function checkKeys(value: unknown, { codes }: KeyRule): Key[] {
    const isKey = (key: Partial<Key> | null) => typeof key?.code === 'string' && typeof key.label === 'string';
    const keys: Key[] = Array.isArray(value) && value.length <= codes.length && value.every(isKey) ? value : [];
    return codes.map((code, i) => keys[i] ?? { code, label: '' });              // Older versions have stored fewer keys
}

// Each panel exists once. Only empty cells may occur several times.
function isArrangement(value: unknown, { panels, names }: PanelRule) {
    return Array.isArray(value) && value.length === panels.length
        && value.every((name, i) => names.includes(name) && (name === 'none' || value.indexOf(name) === i));
}

// Replaces missing and unknown values by the defaults
function load<G extends Group>(group: G, stored = readStorage()[group] ?? {}): Values<G> {
    return Object.fromEntries(Object.entries<Rule>(settings[group]).map(([name, rule]) => {
        const value = stored[name];
        if ('panels' in rule) return [name, isArrangement(value, rule) ? value : [...rule.panels]];
        if ('codes' in rule) return [name, checkKeys(value, rule)];
        if (!('min' in rule)) return [name, rule.find((item) => item === value) ?? rule[0]];
        return [name, Number.isInteger(value) ? Math.max(rule.min, Math.min(rule.max, value as number)) : rule.value];
    })) as Values<G>;
}

class Preferences {

    general = $state.raw(load('general'));
    appearance = $state.raw(load('appearance'));
    emulator = $state.raw(load('emulator'));
    controls = $state.raw(load('controls'));
    inspector = $state.raw(load('inspector'));
    amigaPanels = $state.raw(load('amigaPanels'));
    c64Panels = $state.raw(load('c64Panels'));
    atariPanels = $state.raw(load('atariPanels'));
    warning = $state(loadWarning());            // Shown in the status bar of the hub

    constructor() {

        this.applyAppearance();

        // Another tab has changed the settings
        addEventListener('storage', (e) => {
            if (e.key !== storageKey && e.key !== null) return;
            this.general = load('general');
            this.appearance = load('appearance');
            this.emulator = load('emulator');
            this.controls = load('controls');
            this.inspector = load('inspector');
            this.amigaPanels = load('amigaPanels');
            this.c64Panels = load('c64Panels');
            this.atariPanels = load('atariPanels');
            this.warning = loadWarning();
            this.applyAppearance();
        });
    }

    set<G extends Group>(group: G, values: Partial<Values<G>>) {

        const target = this as Record<Group, object>;
        target[group] = { ...target[group], ...values };
        this.applyAppearance();

        // Without access to the storage, the settings are lost when the page is closed
        try {
            localStorage.setItem(storageKey, JSON.stringify({ ...readStorage(), [group]: target[group] }));
            this.warning = '';
        } catch (e) {
            console.warn(e);
            this.warning = "Your settings can't be saved.";
        }
    }

    // Restores the defaults of a group, or only of the given settings
    reset(group: Group, names?: string[]) {
        this.set(group, Object.fromEntries(Object.entries(load(group, {})).filter(([name]) => names?.includes(name) ?? true)));
    }

    // Tells the style sheet about the settings (see app.css)
    private applyAppearance() {
        const { colorTheme, colorScheme, font, toolbar } = this.appearance;
        Object.assign(document.documentElement.dataset, { colorTheme, colorScheme, font, toolbar });
    }
}

export const preferences = new Preferences();
