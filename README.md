# Silicium Online

Silicium Online brings [Silicium](https://github.com/dirkwhoffmann/silicium) to
the web. It emulates the Commodore Amiga, the Commodore 64, and the Atari 2600 right
in your browser, without any installation.

The project is the successor to [vAmiga.net](https://vamiganet.github.io). It is
made for the browser of a desktop computer and available at
https://silicium-online.github.io. On phones and tablets, we recommend
[vAmigaWeb](https://vamigaweb.github.io) for the Amiga and
[vc64web](https://vc64web.github.io) for the C64.

## How it works

- The emulator is the same as in the desktop app. It is written in C++ and
  compiled to WebAssembly.
- The user interface is written in TypeScript with
  [Svelte](https://svelte.dev) and [Tailwind CSS](https://tailwindcss.com).
- Everything runs on your computer. Your virtual machines are stored by the
  browser, in the same format as in the desktop app (RVM). Nothing is uploaded.
- An assistant creates new machines. Dropping a disk, program, tape, or cartridge
  onto the page creates one, too.
- When you leave a machine, it remembers the inserted disks, tapes, and cartridges,
  as well as modified disks and changed settings. The originals in its media folder
  never change. New ones are added to it, so they can be inserted again later on.
- The C64 and the Amiga have a virtual keyboard.
- Joysticks are operated with the cursor keys and the space bar, or with a second set of keys, so two people
  can play on one keyboard. The keys are shown for a moment when one of these keymaps is selected.
  The Devices page of the settings changes them.
- Game pads work, too. Press a button on the pad, and it appears in the menus of the control ports.
- The Amiga also supports the CD32 pad with its additional buttons. Select it in the Devices settings of the
  machine. It is operated with a game pad, or with keys that are assigned on the Devices page.
- All three emulators have an inspector, which is opened with the bug icon in the toolbar. Programs can be paused,
  executed step by step, and stopped at breakpoints. The window is divided into a grid, two columns, or two rows. One of
  the two columns can be split. Each cell shows a panel of your choice: the screen, CPU (Registers), CPU (Program),
  Trace, Guards (breakpoints and watchpoints), Memory, Events, Logic Analyzer, XRay, or one of the panels for the custom
  chips. The C64 has CIA, VICII, and SID. The Amiga has CIA, Agnus, Denise, Colors, Sprites, Paula, Copper, Blitter,
  Control Ports, and Serial Port. The Atari 2600 has PIA, Audio, and three panels for the TIA. Phones are too small for
  the inspector.
- A machine runs next to the sidebar, which can be hidden. Up to four machines stay open at the
  same time. Click one of them in the sidebar to switch to it, while the others are paused. The icons
  that appear under the mouse pause, reset, or power off a machine. To run several machines at once, open them in different browser tabs. On a phone, only one machine can be open.
- Snapshots save the state of a running machine. They are stored inside of the machine
  and can be restored later on, here or in the desktop app.
- Machines can be exchanged with the desktop app. Drop an RVM or a zipped RVM onto
  the page to import it. Exported machines are saved as ZIP archives.

The original ROMs of the Amiga are not included. The free
[AROS](https://github.com/aros-development-team/AROS) ROM is used instead, which
doesn't run all programs. If you own a Kickstart ROM, you can add it in the settings
of a machine. The browser keeps it for your other machines, too. The settings of the hub
list all stored ROMs, and choose the model and the ROM that are used when you drop a file.

The C64 starts with the free [Open ROMs](https://github.com/MEGA65/open-roms). You can
replace them by the original ones in the settings. The disk drives always need the
original ROM of the VC1541.

The Atari 2600 needs no ROMs. Its games come on cartridges, which are A26 or BIN files.

## The player

Showcases can be embedded in other web pages, like a video. A single line of HTML is enough:

```html
<iframe src="https://silicium-online.github.io/player/#lemons" width="720" height="540" allow="autoplay; fullscreen; gamepad"></iframe>
```

The name after the `#` is the name of the folder in `public/showcases`, without `.rvm`. The player first shows a
picture. The emulator is loaded when the visitor presses the play button. Only one player of a page runs at a time,
and it pauses while it is scrolled out of view.

If a machine has several disks in its media folder, a button in the control bar swaps them. Another button opens
RetroShell. Nothing is saved: the machine starts from scratch each time.

The player also runs machines from other servers. Silicium Online and the desktop app store them in the same format,
so a zipped machine of the desktop app works, too:

```html
<iframe src="https://silicium-online.github.io/player/#https://example.com/game.rvm.zip" width="720" height="540" allow="autoplay; fullscreen; gamepad"></iframe>
```

The server has to allow other pages to load the file by sending the header `Access-Control-Allow-Origin: *`. GitHub Pages
does this. The command "Embed..." in the menu "Machine" saves the file and creates the line.

Browsers don't allow threads in embedded pages. The player therefore has its own versions of the emulators, which
run without them. Both versions are built from the same source code.

## Building from source

You need [Node.js](https://nodejs.org) 22.12 or later, CMake, Ninja, and
[Emscripten](https://emscripten.org) 4.0.10.

Compile the emulator. This is only needed once, and after changes in `cores` or
`bridge`:

```bash
emcmake cmake -S . -B build -G Ninja
cmake --build build
```

Install the packages of the page and start a local web server, which shows all
changes in `src` immediately:

```bash
npm ci --ignore-scripts
npm run dev
```

`npm run check` looks for mistakes in the types, `npm run build` writes the
finished page to `dist`, and `npm run preview` shows it.

## Publishing

The version number of the page is stored in `package.json`.

The page is published by GitHub Pages from the repository
[silicium-online.github.io](https://github.com/silicium-online/silicium-online.github.io).
Clone it next to this folder. The following script builds the page and copies it
into the clone, where it can be checked, committed, and pushed:

```bash
tools/deploy.sh
```

`dist` works on any web server that supports HTTPS. Browsers only allow threads if
two special headers are sent (see `vite.config.ts`). GitHub Pages can't do this, so
a service worker adds them (`src/service-worker.js`). It also stores the page in the
browser, so it works without a connection. The player doesn't need it. A new version is downloaded in the
background and used the next time the page is loaded.

The development server and `npm run preview` send the headers themselves and don't
use the service worker. To try it, use a server that doesn't send them:

```bash
python3 -m http.server 8000 --directory dist
```

## Folders

| Folder | Content |
|---|---|
| `cores` | The emulators and their libraries, copied from Silicium |
| `bridge` | The functions the page calls, one file per emulator |
| `public` | ROMs, showcases, and the compiled emulators |
| `src/hub` | The library of virtual machines, and the format they are stored in |
| `src/emulator` | Everything the emulators have in common |
| `src/amiga` | The parts of the Amiga |
| `src/c64` | The parts of the C64 |
| `src/atari` | The parts of the Atari 2600 |
| `src/player` | The player that is embedded in other web pages |
| `src/sulfur` | The controls, modeled on Sulfur, the toolkit of Silicium |
| `tools` | Scripts that create the colors, icons, and fonts from Silicium's sources, and publish the page |

Run `tools/make-showcases.py` after adding or changing a showcase. It updates the
list that is read by the page.

The only difference between `cores` and the original is that `PAGE_SIZE` is
called `PAGE_BYTES` in `Eeprom.h` and `Eeprom.cpp`, because Emscripten already
uses the old name.

## License

The app as a whole is distributed under the GNU General Public License v3. Parts
of the code are available under more permissive licenses. See [LICENSE](LICENSE)
and [THIRD-PARTY.md](THIRD-PARTY.md) for details.
