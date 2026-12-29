// The Retro Virtual Machine format (see cores/rvlib/Images/RVM). A machine is a folder:
//
//     manifest.json    Describes the machine
//     workspace        The setup script (config.retrosh) and the files it uses
//     media            All disks of the machine, inserted or not

export const platforms = ['AMIGA', 'C64', 'ATARI2600'] as const;
export type Platform = typeof platforms[number];

export type Manifest = {
    format: string,
    version: string,
    platform: Platform,
    name: string,
    created: number,            // In seconds
    modified: number,
    generation?: number,        // Incremented each time the machine is saved
    readOnly?: boolean,
    screenshot?: string,        // A file in the workspace folder
    meta?: { author?: string, description?: string },
    [other: string]: unknown    // Entries this page doesn't know are kept
};

export type RVMFile = { path: string, data: Uint8Array };

export const manifestFile = 'manifest.json';
export const encode = (text: string) => new TextEncoder().encode(text);
export const now = () => Math.floor(Date.now() / 1000);

export function parseManifest(text: string): Manifest {
    const manifest = JSON.parse(text);
    if (manifest?.format !== 'retro-virtual-machine') throw new Error('Not a virtual machine.');
    const result = { platform: 'C64', name: 'Virtual Machine', modified: manifest.created, ...manifest };
    if (!platforms.includes(result.platform) || typeof result.name !== 'string' || typeof result.created !== 'number') {
        throw new Error('The manifest is invalid.');
    }
    return result;
}

export const writeManifest = (manifest: Manifest) => encode(JSON.stringify(manifest, null, 4) + '\n');

// Removes characters that are not allowed in file names on all systems
export const stripIllegalCharacters = (name: string) => name.replace(/[/\\:*?"<>|\x00-\x1f]/g, '').replace(/\s+/g, ' ').trim();
