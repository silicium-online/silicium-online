// Moves machines between the browser and the desktop app. A machine is a folder, which is
// packed into a ZIP archive because browsers can only save files.

import { manifestFile, parseManifest, stripIllegalCharacters, type Manifest, type RVMFile } from './rvm';
import { createZip, isZip, openZip, type ZipEntry } from './zip';

// Something the user has dropped or chosen
export type Item = File | FileSystemDirectoryEntry;

export type ImportedMachine = { manifest: Manifest, files: AsyncIterable<RVMFile> };

const isFolder = (item: Item): item is FileSystemDirectoryEntry => 'isDirectory' in item;

// Has to be called before the event handler returns, because the browser discards the items afterwards
export function droppedItems(transfer: DataTransfer | null): Item[] {
    return [...transfer?.items ?? []].filter((item) => item.kind === 'file').flatMap((item) => {
        const entry = item.webkitGetAsEntry?.();
        return (entry?.isDirectory ? entry as FileSystemDirectoryEntry : item.getAsFile()) ?? [];
    });
}

// Tells if an item contains machines. All others are media files.
export const isMachine = (item: Item) => isFolder(item) || /\.(zip|rvm)$/i.test(item.name);

async function listFolder(folder: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> {

    const reader = folder.createReader();
    const result: FileSystemEntry[] = [];

    // The browser delivers the entries in portions
    for (;;) {
        const entries = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
        if (entries.length === 0) return result;
        result.push(...entries);
    }
}

async function filesOf(folder: FileSystemDirectoryEntry, prefix: string): Promise<ZipEntry[]> {

    const result: ZipEntry[] = [];
    for (const entry of await listFolder(folder)) {
        const path = prefix + entry.name;
        if (entry.isDirectory) {
            result.push(...await filesOf(entry as FileSystemDirectoryEntry, path + '/'));
        } else {
            result.push({ path, read: async () => {
                const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject));
                return new Uint8Array(await file.arrayBuffer());
            } });
        }
    }
    return result;
}

// Lists the files of a dropped folder, which is a machine or contains machines
async function openFolder(folder: FileSystemDirectoryEntry): Promise<ZipEntry[]> {

    const entries = await listFolder(folder);
    if (entries.some((entry) => entry.isFile && entry.name === manifestFile)) return filesOf(folder, '');

    // Don't search the subfolders, because the user may have dropped a large folder by accident
    const machines = entries.filter((entry) => entry.isDirectory && /\.rvm$/i.test(entry.name));
    return (await Promise.all(machines.map((entry) => filesOf(entry as FileSystemDirectoryEntry, entry.name + '/')))).flat();
}

// Files added by macOS
const isJunk = (path: string) => path.split('/').some((part) => part === '__MACOSX' || part === '.DS_Store' || part.startsWith('._'));

const isSafe = (path: string) => path.split('/').every((part) => part !== '' && part !== '.' && part !== '..');

// Finds all machines in a folder or an archive
export async function readMachines(item: Item): Promise<ImportedMachine[]> {

    if (!isFolder(item) && !await isZip(item)) throw new Error(`${item.name} is not a ZIP archive.`);
    const entries = (await (isFolder(item) ? openFolder(item) : openZip(item))).filter(({ path }) => !isJunk(path));

    // Each manifest belongs to a machine, except those inside of other machines
    const roots: string[] = [];
    const manifests = entries.filter(({ path }) => path === manifestFile || path.endsWith('/' + manifestFile))
        .sort((a, b) => a.path.length - b.path.length);
    for (const { path } of manifests) {
        const root = path.slice(0, -manifestFile.length);
        if (!roots.some((other) => root.startsWith(other))) roots.push(root);
    }
    if (roots.length === 0) throw new Error(`${item.name} doesn't contain a virtual machine.`);

    return Promise.all(roots.map(async (root) => {

        const own = entries.filter(({ path }) => path.startsWith(root)).map(({ path, read }) => ({ path: path.slice(root.length), read }));
        if (!own.every(({ path }) => isSafe(path))) throw new Error(`${item.name} contains invalid file names.`);

        let manifest: Manifest;
        const data = await own.find(({ path }) => path === manifestFile)!.read();
        try {
            manifest = parseManifest(new TextDecoder().decode(data));
        } catch {
            throw new Error(`${item.name} doesn't contain a valid virtual machine.`);
        }

        // Read the files one after the other, because they may be large
        async function* files() {
            for (const { path, read } of own) if (path !== manifestFile) yield { path, data: await read() };
        }
        return { manifest, files: files() };
    }));
}

// Packs a machine. Unpacking the archive creates a folder that can be opened with the desktop app.
export async function exportMachine(manifest: Manifest, files: RVMFile[]) {
    const name = (stripIllegalCharacters(manifest.name).replace(/^[. ]+/, '') || 'Untitled') + '.rvm';
    return { name: name + '.zip', data: await createZip(files.map(({ path, data }) => ({ path: `${name}/${path}`, data }))) };
}
