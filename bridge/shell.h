// -----------------------------------------------------------------------------
// This file is part of Silicium Online
//
// Copyright (C) Dirk W. Hoffmann. www.dirkwhoffmann.de
// Licensed under the GNU General Public License v3
//
// See https://www.gnu.org for license information
// -----------------------------------------------------------------------------

// The functions for RetroShell. They are the same for all emulators. Each one includes this
// file after it has defined 'emu' and 'guarded'.

#pragma once

// What has happened since the last call of getShellEvents() (see src/emulator/retro-shell.svelte.ts)
static constexpr int shellHasChanged  = 1;      // There is new text, or the cursor has moved
static constexpr int shellHasExecuted = 2;      // A command or a script has been executed
static constexpr int shellWantsClose  = 4;      // The user has entered 'close'
static constexpr int shellWantsQuit   = 8;      // The user has entered 'shutdown'
static std::atomic<int> shellEvents = 0;

// Called by the emulator thread
static void onShellMessage(const Message &msg)
{
    // The remote shells have other numbers
    if (msg.value != 0) return;

    switch (msg.type) {

        case Msg::RSH_UPDATE:   shellEvents |= shellHasChanged; break;
        case Msg::RSH_DONE:
        case Msg::RSH_ERROR:    shellEvents |= shellHasExecuted; break;
        case Msg::RSH_CLOSE:    shellEvents |= shellWantsClose; break;
        case Msg::ABORT:        shellEvents |= shellWantsQuit; break;
        default:                break;
    }
}

extern "C" {

EMSCRIPTEN_KEEPALIVE int getShellEvents() { return shellEvents.exchange(0); }

// Returns the contents of the console. The input line comes last and is followed by a space.
// The text is valid until the next call.
EMSCRIPTEN_KEEPALIVE const char *getShellText()
{
    static std::string text;
    guarded([] { text = emu->retroShell.text(); });
    return text.c_str();
}

// Returns the position of the cursor relative to the end of the input line (0 or negative)
EMSCRIPTEN_KEEPALIVE int getShellCursor()
{
    // The function has a different name in the Atari core
    return [](auto &shell) {
        if constexpr (requires { shell.cursorRel(); }) return int(shell.cursorRel()); else return int(shell.getInfo().cursorRel);
    }(emu->retroShell);
}

EMSCRIPTEN_KEEPALIVE void pressShellKey(int key, bool shift) { guarded([&] { emu->retroShell.press(RSKey(key), shift); }); }
EMSCRIPTEN_KEEPALIVE void typeIntoShell(const char *text) { guarded([&] { emu->retroShell.press(std::string(text)); }); }

}
