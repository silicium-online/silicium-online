// Stores the user's machines and ROMs in the private file system of the browser. Each machine is a
// folder named *.rvm, with the same contents as in the desktop app.

import { manifestFile, now, parseManifest, stripIllegalCharacters, writeManifest, type Manifest, type RVMFile } from './rvm';

const suffix = '.rvm';

// 'damage' is set if the manifest can't be read. It tells the reason.
export type StoredMachine = { id: string, manifest: Manifest, damage?: string };

async function topFolder(name: string) {
    try {
        const root = await navigator.storage.getDirectory();
        return await root.getDirectoryHandle(name, { create: true });
    } catch {
        throw new Error('This browser does not allow the page to store files. This is often the case in private windows.');
    }
}

const machinesFolder = () => topFolder('machines');
export const romsFolder = () => topFolder('roms');

const machineFolder = async (id: string) => (await machinesFolder()).getDirectoryHandle(id + suffix);

async function readFolder(folder: FileSystemDirectoryHandle, wanted: (path: string) => boolean, prefix = ''): Promise<RVMFile[]> {

    const files: RVMFile[] = [];
    for await (const [name, handle] of folder.entries()) {
        if (!wanted(prefix + name + (handle.kind === 'directory' ? '/' : ''))) continue;
        if (handle.kind === 'directory') {
            files.push(...await readFolder(handle as FileSystemDirectoryHandle, wanted, `${prefix}${name}/`));
        } else {
            const file = await (handle as FileSystemFileHandle).getFile();
            files.push({ path: prefix + name, data: new Uint8Array(await file.arrayBuffer()) });
        }
    }
    return files;
}

async function listFolder(folder: FileSystemDirectoryHandle, prefix = ''): Promise<string[]> {
    const paths: string[] = [];
    for await (const [name, handle] of folder.entries()) {
        if (handle.kind === 'directory') paths.push(...await listFolder(handle as FileSystemDirectoryHandle, `${prefix}${name}/`));
        else paths.push(prefix + name);
    }
    return paths;
}

export type FileEntry = { path: string, size: number };

async function listSizes(folder: FileSystemDirectoryHandle, prefix = ''): Promise<FileEntry[]> {
    const files: FileEntry[] = [];
    for await (const [name, handle] of folder.entries()) {
        if (handle.kind === 'directory') files.push(...await listSizes(handle as FileSystemDirectoryHandle, `${prefix}${name}/`));
        else files.push({ path: prefix + name, size: (await (handle as FileSystemFileHandle).getFile()).size });
    }
    return files;
}

export async function readFile(folder: FileSystemDirectoryHandle, path: string) {
    const parts = path.split('/');
    for (const part of parts.slice(0, -1)) folder = await folder.getDirectoryHandle(part);
    return (await folder.getFileHandle(parts.at(-1)!)).getFile();
}

export async function writeFile(folder: FileSystemDirectoryHandle, path: string, data: Uint8Array) {

    const parts = path.split('/');
    for (const part of parts.slice(0, -1)) folder = await folder.getDirectoryHandle(part, { create: true });
    const stream = await (await folder.getFileHandle(parts.at(-1)!, { create: true })).createWritable();
    try {
        await stream.write(data as Uint8Array<ArrayBuffer>);
        await stream.close();                                   // The file changes at this point, not earlier
    } catch (e) {
        await stream.abort().catch(() => { });
        if ((e as Error).name === 'QuotaExceededError') throw new Error('There is not enough space left in the browser.');
        throw e;
    }
}

function damageOf(e: Error) {
    switch (e.name) {
        case 'NotFoundError':   return `The file ${manifestFile} is missing.`;
        case 'SyntaxError':
        case 'Error':           return `The contents of the file ${manifestFile} are not valid.`;       // See parseManifest()
        default:                return e.message;
    }
}

// Lists all machines. Folders without a valid manifest are damaged machines, which are named after the folder.
export async function listMachines(): Promise<StoredMachine[]> {

    const machines: StoredMachine[] = [];
    for await (const [name, handle] of (await machinesFolder()).entries()) {
        if (handle.kind !== 'directory' || !name.endsWith(suffix)) continue;
        const id = name.slice(0, -suffix.length);
        try {
            const file = await readFile(handle as FileSystemDirectoryHandle, manifestFile);
            machines.push({ id, manifest: parseManifest(await file.text()) });
        } catch (e) {
            console.warn(name, e);
            const manifest: Manifest = { format: '', version: '', platform: 'C64', name: id, created: 0, modified: 0 };
            machines.push({ id, manifest, damage: damageOf(e as Error) });
        }
    }
    return machines;
}

// Reads all files, or only the ones that are wanted. The paths of folders end with a slash.
export const readMachine = async (id: string, wanted: (path: string) => boolean = () => true) => readFolder(await machineFolder(id), wanted);
export const listFiles = async (id: string) => listFolder(await machineFolder(id));
export const listFileSizes = async (id: string) => listSizes(await machineFolder(id));
export const readMachineFile = async (id: string, path: string) => readFile(await machineFolder(id), path);

// Creates a machine. The folder is named after the machine and gets a number if the name is taken.
export async function createMachine(manifest: Manifest, files: Iterable<RVMFile> | AsyncIterable<RVMFile>): Promise<StoredMachine> {

    const folder = await machinesFolder();
    const taken = new Set<string>();
    for await (const name of folder.keys()) taken.add(name.toLowerCase());

    // Don't create hidden files
    const base = stripIllegalCharacters(manifest.name).replace(/^[. ]+/, '').slice(0, 100) || 'Untitled';
    let id = base;
    for (let nr = 2; taken.has((id + suffix).toLowerCase()); nr++) id = `${base} ${nr}`;

    const target = await folder.getDirectoryHandle(id + suffix, { create: true });
    try {
        for await (const file of files) if (file.path !== manifestFile) await writeFile(target, file.path, file.data);

        // The manifest comes last, because it turns the folder into a machine
        await writeFile(target, manifestFile, writeManifest(manifest));
    } catch (e) {
        await folder.removeEntry(id + suffix, { recursive: true }).catch(() => { });
        throw e;
    }
    return { id, manifest };
}

export type Changes = { files?: RVMFile[], removed?: string[], manifest?: Partial<Manifest> };

// Writes and removes files, and changes the manifest. The function receives the current manifest.
export async function updateMachine(id: string, edit: (manifest: Manifest) => Changes) {

    const folder = await machineFolder(id);

    // Another tab may have changed the manifest
    const manifest = parseManifest(await (await readFile(folder, manifestFile)).text());

    const { files = [], removed = [], manifest: changes } = edit(manifest);
    for (const file of files) await writeFile(folder, file.path, file.data);
    await writeFile(folder, manifestFile, writeManifest({ ...manifest, ...changes, modified: now(), generation: (manifest.generation ?? 0) + 1 }));

    // Nothing refers to these files any more, so a failure does no harm
    for (const path of removed) {
        try {
            const parts = path.split('/');
            let parent = folder;
            for (const part of parts.slice(0, -1)) parent = await parent.getDirectoryHandle(part);
            await parent.removeEntry(parts.at(-1)!);
        } catch { }
    }
}

export async function deleteFile(folder: FileSystemDirectoryHandle, name: string) {
    await folder.removeEntry(name);
}

export async function deleteMachine(id: string) {
    await (await machinesFolder()).removeEntry(id + suffix, { recursive: true });
}

// Asks the browser not to delete the machines when it runs out of space
export async function requestPersistence() {
    if (!await navigator.storage.persisted()) await navigator.storage.persist();
}
