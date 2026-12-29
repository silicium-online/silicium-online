// The settings of the hub (see Preferences.h). They are stored by the browser and apply to all machines.

// The allowed values of each setting. The first one is the default.
const settings = {
    general: {
        sortMode: ['platform-name', 'platform-created', 'platform-modified', 'name', 'created', 'modified'],
        showcases: ['show', 'hide']
    },
    appearance: {
        colorScheme: ['system', 'light', 'dark'],
        font: ['system', 'classic', 'futuristic'],
        resizing: ['letterbox', 'stretch', 'crop'],
        statusBar: ['windows', 'always', 'never'],
        toolbar: ['large', 'small']
    },
    emulator: {
        amigaModel: ['A500', 'A1000', 'A2000', 'A500P', 'A600', 'A1200', 'A3000', 'A4000'],
        amigaRom: ['native', 'aros', 'kickslopstart', 'diag']
    }
} as const;

type Settings = typeof settings;
export type Group = keyof Settings;
type Values<G extends Group> = { -readonly [K in keyof Settings[G]]: Settings[G][K] extends readonly (infer T)[] ? T : never };

const storageKey = 'preferences';

function readStorage(): Record<string, Record<string, unknown> | undefined> {
    try { return JSON.parse(localStorage.getItem(storageKey) ?? '{}') ?? {}; } catch { return {}; }
}

// Replaces missing and unknown values by the defaults
function load<G extends Group>(group: G): Values<G> {
    const stored = readStorage()[group] ?? {};
    return Object.fromEntries(Object.entries<readonly string[]>(settings[group]).map(([name, values]) =>
        [name, values.find((value) => value === stored[name]) ?? values[0]])) as Values<G>;
}

class Preferences {

    general = $state.raw(load('general'));
    appearance = $state.raw(load('appearance'));
    emulator = $state.raw(load('emulator'));

    constructor() {

        this.applyAppearance();

        // Another tab has changed the settings
        addEventListener('storage', (e) => {
            if (e.key !== storageKey && e.key !== null) return;
            this.general = load('general');
            this.appearance = load('appearance');
            this.emulator = load('emulator');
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
        } catch (e) { console.warn(e); }
    }

    reset(group: Group) {
        this.set(group, Object.fromEntries(Object.entries(settings[group]).map(([name, values]) => [name, values[0]])));
    }

    // Tells the style sheet about the settings (see app.css)
    private applyAppearance() {
        const { colorScheme, font, toolbar } = this.appearance;
        Object.assign(document.documentElement.dataset, { colorScheme, font, toolbar });
    }
}

export const preferences = new Preferences();
