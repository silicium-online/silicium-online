# Silicium Online

Silicium Online brings [Silicium](https://github.com/dirkwhoffmann/silicium) to
the web. It emulates the Commodore Amiga right in your browser, without any
installation. The Commodore 64 and the Atari 2600 are planned to follow.

The project is the successor to [vAmiga.net](https://vamiganet.github.io) and is
still in an early stage. Once it is ready, it will be available at
https://silicium-online.github.io.

## How it works

- The emulator is the same as in the desktop app. It is written in C++ and
  compiled to WebAssembly.
- The user interface is written in TypeScript with
  [Svelte](https://svelte.dev) and [Tailwind CSS](https://tailwindcss.com).
- Everything runs on your computer. The disks you open are not uploaded.

The original ROMs of the Amiga are not included. The free
[AROS](https://github.com/aros-development-team/AROS) ROM is used instead, which
doesn't run all programs.

## License

The app as a whole is distributed under the GNU General Public License v3. Parts
of the code are available under more permissive licenses. See [LICENSE](LICENSE)
for details.
