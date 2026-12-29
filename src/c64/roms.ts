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

// The original ROMs in order of preference (see MachineFactory.cpp). All models use the same ones.
const originals: Record<RomType, string[]> = {
    C64_BASIC: ['V2'], C64_KERNAL: ['V3', 'V2', 'V1'], C64_CHAR: ['V1'],
    C64_VC1541: ['MOS 251968-03', 'MOS 251968-02', 'MOS 251968-01', 'MOS 355640-01']
};

// Returns a complete set of original ROMs if the user owns one
export function originalRoms(roms: RomInfo[]) {
    const result = romSlots.flatMap(({ type }) => originals[type].flatMap((revision) =>
        roms.find((rom) => rom.type === type && rom.vendor === 'COMMODORE' && rom.revision === revision) ?? []).slice(0, 1));
    return result.length === romSlots.length ? result : undefined;
}
