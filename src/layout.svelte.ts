// The arrangement of the page: the sidebar on the left, and the hub or the emulator next to it

import { MediaQuery } from 'svelte/reactivity';
import { router } from './router.svelte';
import { isHub, running } from './running.svelte';

const storageKey = 'sidebar';

// The choice of the user survives a reload, but doesn't apply to other tabs
function readStorage() {
    try { return sessionStorage.getItem(storageKey); } catch { return null; }
}

class Layout {

    // The same width as 'max-sm' in the style sheets, or a phone that is held sideways
    private readonly phone = new MediaQuery('(width < 40rem) or (height < 30rem)');
    private sidebar = $state<boolean>();            // Undefined, if the user has not decided yet
    private readonly startsInHub = isHub(location.hash);

    showsMenu = $state(false);                      // Selects the menus if they share the header with the icons

    constructor() {

        const stored = readStorage();
        if (stored) this.sidebar = stored === 'shown';
    }

    // There is no space for a sidebar next to the emulator
    get isPhone() { return this.phone.current; }

    // If the address of a machine is opened in a new tab, the user is most likely only interested in this machine
    get showSidebar() {
        if (!running.isVisible) return this.sidebar ?? true;
        return !this.isPhone && (this.sidebar ?? this.startsInHub);
    }

    set showSidebar(value) {
        this.sidebar = value;
        try { sessionStorage.setItem(storageKey, value ? 'shown' : 'hidden'); } catch { }
    }

    toggleSidebar() { this.showSidebar = !this.showSidebar; }

    showHub() {
        this.showSidebar = true;
        router.open('#/');
    }
}

export const layout = new Layout();
