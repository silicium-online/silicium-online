// The models of the C64. The numbers are the ones of ModelPreset, which come in a PAL and an NTSC version.
export const models = [
    { name: 'Early C64', preset: 'PAL_OLD', pal: 2, ntsc: 5 },
    { name: 'C64', preset: 'PAL', pal: 0, ntsc: 3 },
    { name: 'C64 II', preset: 'PAL_II', pal: 1, ntsc: 4 }
] as const;

export type Model = typeof models[number];
