// The volume of the player

import { audio } from '../emulator/audio.svelte';

class Volume {

    private value = $state(1);
    muted = $state(false);

    get level() { return this.muted ? 0 : this.value; }

    set(value: number) {
        this.muted = value === 0;
        if (value > 0) this.value = value;
        audio.volume = this.level;
    }

    toggle() {
        this.muted = !this.muted;
        audio.volume = this.level;
    }
}

export const volume = new Volume();
