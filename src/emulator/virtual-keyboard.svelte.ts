// The behavior all virtual keyboards have in common

import { SvelteSet } from 'svelte/reactivity';

type Machine = {
    isDown: (key: number) => boolean,
    pressKey: (key: number, down: boolean) => void,
    isQualifier: (key: number) => boolean,      // Keys that are used together with other keys, such as Shift
    isLock: (key: number) => boolean            // Keys that stay down until they are pressed again
};

export class VirtualKeyboard {

    private held = new Set<number>();
    qualifiers = new SvelteSet<number>();       // The qualifiers that are released after the next key

    // 'onused' is called after a key has been clicked with the mouse
    constructor(private machine: Machine, private onused: () => void) { }

    // Called if the right mouse button has been pressed. The key stays down.
    toggle(key: number) { this.machine.pressKey(key, !this.machine.isDown(key)); }

    // Qualifiers stay down until another key has been pressed, because a mouse can't press two keys at once
    press(key: number) {
        if (this.machine.isLock(key)) return this.toggle(key);
        if (this.machine.isQualifier(key)) {
            if (this.machine.isDown(key)) this.qualifiers.delete(key); else this.qualifiers.add(key);
            return this.toggle(key);
        }
        this.held.add(key);
        this.machine.pressKey(key, true);
    }

    release(key: number, pointerType: string) {
        if (!this.held.delete(key)) return;
        this.machine.pressKey(key, false);
        this.releaseQualifiers();

        // With a finger, more keys are likely to follow
        if (pointerType === 'mouse') this.onused();
    }

    private releaseQualifiers() {
        for (const key of this.qualifiers) this.machine.pressKey(key, false);
        this.qualifiers.clear();
    }

    // Has to be called when the keyboard disappears
    close() {
        for (const key of this.held) this.machine.pressKey(key, false);
        this.held.clear();
        this.releaseQualifiers();
    }
}
