// Tells the user for a few seconds which keys a keymap uses (see SiKeyHint.svelte)

import type { KeySet } from '../preferences.svelte';
import type { KeyAction } from './key-sets.svelte';

export type Hint = { set: KeySet, actions: KeyAction[] };

const duration = 5000;

class KeyHint {

    current = $state.raw<Hint>();
    private timer = 0;

    show(hint: Hint) {
        clearTimeout(this.timer);
        this.current = hint;
        this.timer = window.setTimeout(() => this.clear(), duration);
    }

    clear() {
        clearTimeout(this.timer);
        this.current = undefined;
    }
}

export const keyHint = new KeyHint();
