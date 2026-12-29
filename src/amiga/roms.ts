// The free ROMs that are included in the page. They are also part of the desktop app.

type File = { path: string, crc: string };
export type BundledRom = { name: string, rom: File, ext?: File };

// A replacement for the Kickstart ROM. It consists of two parts.
export const aros = {
    name: 'AROS',
    rom: { path: 'roms/aros-20260820-rom.bin', crc: '7AE94477' },
    ext: { path: 'roms/aros-20260820-ext.bin', crc: '6F9A4AD2' }
} satisfies BundledRom;

export const diagRom: BundledRom = { name: 'DiagROM', rom: { path: 'roms/diagrom-20.bin', crc: '157CE67A' } };
export const kickSlopStart: BundledRom = { name: 'KickSlopStart', rom: { path: 'roms/kickslopstart-00-02-72.rom', crc: 'FD127C3F' } };
export const bundledRoms: BundledRom[] = [aros, diagRom, kickSlopStart];

export const isBundled = (crc: string) => bundledRoms.some(({ rom, ext }) => rom.crc === crc || ext?.crc === crc);
