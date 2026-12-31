// The consoles only differ in the TV standard, which is the name of the TIA revision, or AUTO if the game decides
export const models = [
    { name: 'Automatic', preset: 'AUTO' },
    { name: 'NTSC', preset: 'NTSC' },
    { name: 'PAL', preset: 'PAL' },
    { name: 'SECAM', preset: 'SECAM' }
] as const;

export type Model = typeof models[number];
