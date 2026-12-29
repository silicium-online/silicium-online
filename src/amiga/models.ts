import type { RomInfo } from '../hub/roms.svelte';

// The models in the order of ModelPreset. The ROMs are the ones a model was sold with, in order of
// preference (see RomManager::shippedAmigaRoms). The CD consoles need a second ROM and a CD.
export const models = [
    { name: 'Amiga 500', preset: 'A500', rom: 'Kickstart 1.3', crcs: ['C4F0F55F'] },
    { name: 'Amiga 1000', preset: 'A1000', rom: 'Boot ROM', crcs: ['62F11C04', '0B1AD2D0'] },
    { name: 'Amiga 2000', preset: 'A2000', rom: 'Kickstart 1.3', crcs: ['C4F0F55F'] },
    { name: 'Amiga 500+', preset: 'A500P', rom: 'Kickstart 2.04', crcs: ['C3BDB240'] },
    { name: 'Amiga 600', preset: 'A600', rom: 'Kickstart 2.05', crcs: ['43B0DF7B', '64466C2A', '83028FB5'] },
    { name: 'Amiga 1200', preset: 'A1200', rom: 'Kickstart 3.0', crcs: ['6C9B07D2'] },
    { name: 'Amiga 3000', preset: 'A3000', rom: 'Kickstart 2.04', crcs: ['234A7233', '9A15519D'] },
    { name: 'Amiga 4000', preset: 'A4000', rom: 'Kickstart 3.1', crcs: ['D6BAE334', '917100A0', '9E6AC152'] },
    { name: 'CDTV', preset: 'CDTV' },
    { name: 'CD32', preset: 'CD32' }
] as const;

export type Model = Extract<typeof models[number], { crcs: readonly string[] }>;

// The models that can start a floppy disk with a single ROM
export const floppyModels = models.filter((model): model is Model => 'crcs' in model);

// Returns the original ROM of a model if the user owns it
export function originalRom({ crcs }: Model, roms: RomInfo[]) {
    for (const crc of crcs) {
        const rom = roms.find((rom) => rom.crc === crc);
        if (rom) return rom;
    }
}
