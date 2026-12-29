// The Retro Virtual Machine format (see cores/rvlib/Images/RVM). A machine is a folder:
//
//     manifest.json    Describes the machine
//     workspace        The setup script (config.retrosh) and the files it uses
//     media            All disks of the machine, inserted or not
//     snapshots        The snapshots and their screenshots

export const platforms = ['AMIGA', 'C64', 'ATARI2600'] as const;
export type Platform = typeof platforms[number];

export type Snapshot = {
    version: string,
    platform: Platform,
    name: string,               // Empty if the user has not chosen a name
    created: number,
    modified: number,
    binary: string,             // Files in the snapshots folder
    screenshot: string,

    // The floppy disks in the drives ('df0' or 'drive8'). 'kept' tells if the disk belongs to the workspace.
    // Only known to this page. The desktop app ignores this entry and doesn't write it.
    disks?: Record<string, { name: string, kept: boolean }>
};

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
    snapshots?: Snapshot[],     // The latest one comes first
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

    // Only keep valid snapshots
    if (result.snapshots) {
        const isFile = (name: unknown) => typeof name === 'string' && !/[/\\]|^\.*$/.test(name);
        result.snapshots = (Array.isArray(result.snapshots) ? result.snapshots as Snapshot[] : [])
            .filter((snapshot) => isFile(snapshot?.binary) && typeof snapshot.created === 'number')
            .map((snapshot) => ({ ...snapshot, name: snapshot.name ?? '', screenshot: isFile(snapshot.screenshot) ? snapshot.screenshot : '' }));
    }
    return result;
}

export const snapshotFolder = 'snapshots/';

// All files of a snapshot
export const snapshotFiles = ({ binary, screenshot }: Snapshot) => [binary, screenshot].filter(Boolean).map((name) => snapshotFolder + name);

// The part of a snapshot's address that follows the machine
export const snapshotId = ({ binary }: Snapshot) => binary.replace(/\.[^.]*$/, '');

// Snapshots without a name are called by their date, such as "2026-12-29 14:05:09"
export function snapshotName({ name, created }: Snapshot) {
    const date = new Date(created * 1000);
    return name || new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 19).replace('T', ' ');
}

export const writeManifest = (manifest: Manifest) => encode(JSON.stringify(manifest, null, 4) + '\n');

// Removes characters that are not allowed in file names on all systems
export const stripIllegalCharacters = (name: string) => name.replace(/[/\\:*?"<>|\x00-\x1f]/g, '').replace(/\s+/g, ' ').trim();
