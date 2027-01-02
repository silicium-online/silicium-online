// Plays the sound of the running emulator

import audioPlayer from './audio-player.js?url&no-inline';
import type { Core } from './core';

class AudioOutput {

    silent = $state(false);                 // The browser still blocks the sound

    private context?: AudioContext;         // Shared by all machines
    private gain?: GainNode;
    private level = 1;
    private player?: Promise<AudioWorkletNode>;
    private source?: { core: Core, isVisible: () => boolean };

    // Browsers only allow sound after a click or a key press. Has to be called from there.
    prepare() {

        if (!this.context) {
            const context = this.createContext();
            if (!context) return;
            this.context = context;
            context.onstatechange = () => this.silent = context.state !== 'running';
            this.silent = context.state !== 'running';
        }

        // The promise stays open for as long as the browser blocks the sound
        if (this.context.state !== 'running') this.context.resume().catch(() => { });
    }

    // The emulators also work without sound. connect() reports the error.
    private createContext() {
        try { return new AudioContext(); } catch (e) { console.warn(e); }
    }

    // Called on all clicks and key presses. Starts the sound if the browser has blocked it.
    unblock() {
        if (this.silent) this.prepare();
    }

    // The volume of the page (0 ... 1), in addition to the one of the emulator
    set volume(value: number) {
        this.level = value;
        if (this.gain) this.gain.gain.value = value;
    }

    // Connects an emulator with the speakers. The function tells if the page is currently drawing pictures.
    async connect(core: Core, isVisible: () => boolean) {

        const source = this.source = { core, isVisible };
        this.prepare();
        this.player ??= this.createPlayer(this.context!);
        const player = await this.player;
        if (source !== this.source) return;

        // Drop the last samples of the previous machine
        player.port.postMessage(null);
        core._setSampleRate(this.context!.sampleRate);
    }

    // Has to be called before an emulator is paused or closed
    disconnect(core?: Core) {

        // Another machine may already be playing
        if (this.source && this.source.core !== core) return;
        this.source = undefined;
        this.context?.suspend().catch(() => { });
        this.silent = false;
    }

    private async createPlayer(context: AudioContext) {

        await context.audioWorklet.addModule(new URL(audioPlayer, document.baseURI));

        // The player asks for the next samples
        const player = new AudioWorkletNode(context, 'audio-player', { outputChannelCount: [2] });
        player.port.onmessage = () => {

            let chunk = new Float32Array(2048);
            if (this.source) {
                const { core, isVisible } = this.source;
                const pos = core._readAudio() >> 2;
                chunk = core.HEAPF32.slice(pos, pos + 2048);

                // Keep the emulator running in a background tab, where no pictures are drawn. A second
                // wake-up in a visible tab would make the emulator skip pictures on a 60 Hz screen.
                if (!isVisible()) core._wakeUp();
            }
            player.port.postMessage(chunk, [chunk.buffer]);
        };
        this.gain = new GainNode(context, { gain: this.level });
        player.connect(this.gain).connect(context.destination);
        return player;
    }
}

export const audio = new AudioOutput();
