// The connection to RetroShell, the console of the emulators

import type { Core } from './core';

// See RSKey in RetroShellTypes.h
export const shellKeys = { up: 0, down: 1, left: 2, right: 3, delete: 6, cut: 7, backspace: 8, home: 9, end: 10, tab: 11, return: 12 };

// See bridge/shell.h
const events = { changed: 1, executed: 2, close: 4, quit: 8 };

// The console only knows the characters of the ASCII table
export const printable = (text: string) => text.replace(/\r\n?/g, '\n').replace(/\t/g, ' ').replace(/[^\n -~]/g, '');

export class RetroShell {

    isOpen = $state(false);
    text = $state.raw('');              // Ends with the input line and a space
    cursor = $state(0);                 // Position in the text

    onquit?: () => void;                // The user has entered 'shutdown'

    private core?: Core;

    // 'onexecuted' is called after a command, which may have changed the machine in any way
    constructor(private onexecuted: () => void) { }

    open(core: Core) {
        this.core = core;
        core._getShellEvents();         // Forget what has happened before
        this.isOpen = true;
        this.read();
    }

    close() { this.isOpen = false; }

    // Called when the emulator is closed
    reset() {
        this.close();
        this.core = undefined;
        this.text = '';
    }

    // Called once per screen refresh. A script may still be running after the console has been closed.
    update() {
        const happened = this.core?._getShellEvents();
        if (!happened) return;
        if (happened & events.executed) this.onexecuted();
        if (happened & events.close) this.close();
        if (happened & events.changed && this.isOpen) this.read();
        if (happened & events.quit) this.onquit?.();
    }

    private read() {
        const core = this.core!;
        this.text = core.UTF8ToString(core._getShellText());
        this.cursor = Math.max(0, this.text.length + core._getShellCursor() - 1);
    }

    press(key: keyof typeof shellKeys, shift = false) { this.core?._pressShellKey(shellKeys[key], shift ? 1 : 0); }

    type(text: string) {
        const { core } = this;
        const input = printable(text);
        if (!core || !input) return;
        const ptr = core._malloc(input.length + 1);
        if (!ptr) return;
        core.stringToUTF8(input, ptr, input.length + 1);
        core._typeIntoShell(ptr);
        core._free(ptr);
    }
}
