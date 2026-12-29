import type { RomInfo } from '../hub/roms.svelte';

// The ROMs of the C64 in the order of the settings window. The numbers are the ones of RomType.
export const romSlots = [
    { type: 'C64_BASIC', nr: 1, name: 'Basic Rom', hint: 'Required' },
    { type: 'C64_KERNAL', nr: 3, name: 'Kernal Rom', hint: 'Required' },
    { type: 'C64_CHAR', nr: 2, name: 'Character Rom', hint: 'Required' },
    { type: 'C64_VC1541', nr: 4, name: 'VC1541 Rom', hint: 'Needed for disks' }
] as const;

export type RomSlot = typeof romSlots[number];
export type RomType = RomSlot['type'];
export type Roms = Record<RomType, RomInfo | null>;

export const noRoms = (): Roms => ({ C64_BASIC: null, C64_KERNAL: null, C64_CHAR: null, C64_VC1541: null });
