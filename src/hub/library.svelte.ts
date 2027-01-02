// The list of all machines: the ones of the user, and the showcases

import { addressOf, fetchBytes } from '../emulator/core';
import * as storage from './storage';
import { emptyMachine, machineFromFiles, type Spec } from './factory';
import { exportMachine, readMachines, type Item } from './transfer';
import { saveFile } from '../emulator/files';
import { preferences } from '../preferences.svelte';
import { manifestFile, now, snapshotFiles, snapshotFolder, snapshotId, snapshotName, writeManifest, type Manifest, type Platform, type RVMFile, type Snapshot } from './rvm';

export type Machine = {
    key: string,                // Identifies the machine, and is its address in the page
    id: string,
    isShowcase: boolean,
    manifest: Manifest,
    files?: string[],           // Only known for showcases
    contents?: RVMFile[],       // Only used by the player, for machines from other servers
    damage?: string             // Tells why the machine can't be used. The manifest only contains its name in this case.
};

export type Section = { id: Platform | 'ALL' | 'DAMAGED', title: string, machines: Machine[] };

export const isWritable = (machine: Machine) => !machine.isShowcase && !machine.manifest.readOnly && !machine.damage;

const titles: [Platform, string][] = [['C64', 'COMMODORE 64'], ['AMIGA', 'COMMODORE AMIGA'], ['ATARI2600', 'ATARI 2600']];

export const snapshotsOf = (machine: Machine | undefined) => machine?.manifest.snapshots ?? [];
export const snapshotKey = (machine: Machine, snapshot: Snapshot) => `${machine.key}/${encodeURIComponent(snapshotId(snapshot))}`;

const folderOf = (machine: Machine) => `showcases/${machine.id}.rvm/`;

class Library {

    machines = $state.raw<Machine[]>([]);
    selected = $state('');                      // The key of the selected machine or snapshot
    expanded = $state<Record<string, boolean>>({});         // The machines whose snapshots are visible
    error = $state('');
    warning = $state('');                       // Shown in the status bar if the machines of the user can't be read

    private showcases: Machine[] = [];
    private readonly channel = new BroadcastChannel('library');

    // The machines that appear in the sidebar. The latest ones come first if they are sorted by time.
    private readonly sorted = $derived.by(() => {
        const { sortMode, showcases } = preferences.general;
        const visible = this.machines.filter((m) => !m.isShowcase || showcases === 'show');
        const byName = (a: Machine, b: Machine) => a.manifest.name.localeCompare(b.manifest.name, undefined, { sensitivity: 'base' });
        if (sortMode.endsWith('created')) return visible.sort((a, b) => b.manifest.created - a.manifest.created || byName(a, b));
        if (sortMode.endsWith('modified')) return visible.sort((a, b) => b.manifest.modified - a.manifest.modified || byName(a, b));
        return visible.sort(byName);
    });

    // Nobody knows the platform of a damaged machine, so they have a section of their own
    readonly sections: Section[] = $derived.by(() => {
        const intact = this.sorted.filter((m) => !m.damage);
        return [
            ...preferences.general.sortMode.startsWith('platform')
                ? titles.map(([id, title]) => ({ id, title, machines: intact.filter((m) => m.manifest.platform === id) }))
                : [{ id: 'ALL' as const, title: 'VIRTUAL MACHINES', machines: intact }],
            { id: 'DAMAGED' as const, title: 'DAMAGED MACHINES', machines: this.sorted.filter((m) => m.damage) }
        ].filter((section) => section.machines.length > 0);
    });

    // The selected machine, and the selected snapshot of it
    readonly current = $derived(this.sorted.find((m) => m.key === this.selected || this.selected.startsWith(m.key + '/')));
    readonly currentSnapshot = $derived(this.current && this.findSnapshot(this.current, this.selected));

    // Resolved as soon as the list is complete
    readonly ready: Promise<void>;

    constructor() {

        this.ready = this.load();

        // Another tab has changed the library
        this.channel.onmessage = () => this.refresh();
    }

    private async load() {

        try {
            const index = JSON.parse(new TextDecoder().decode(await fetchBytes('showcases/index.json')));
            this.showcases = index.map(({ id, manifest, files }: { id: string, manifest: Manifest, files: string[] }) =>
                ({ key: `#/showcase/${encodeURIComponent(id)}`, id, manifest, files, isShowcase: true }));
        } catch (e) {
            this.error = (e as Error).message;
        }
        await this.refresh();
    }

    private async refresh() {

        let stored: storage.StoredMachine[] = [];

        // Without access to the storage, the showcases still work. Creating a machine reports the reason.
        try {
            stored = await storage.listMachines();
            this.warning = '';
        } catch (e) {
            console.warn(e);
            this.warning = (e as Error).message;
        }

        this.machines = [...this.showcases, ...stored.map(({ id, manifest, damage }) =>
            ({ key: `#/machine/${encodeURIComponent(id)}`, id, manifest, damage, isShowcase: false }))];
        if (!this.current) this.selected = '';
        else if (this.selected !== this.current.key && !this.currentSnapshot) this.selected = this.current.key;
    }

    private async changed() {
        this.channel.postMessage('changed');
        await this.refresh();
    }

    // Runs an action of the user and reports errors
    private async perform<T>(action: () => Promise<T>) {
        try { return await action(); } catch (e) { this.error = (e as Error).message; }
    }

    find(key: string) { return this.machines.find((m) => m.key === key); }

    findSnapshot(machine: Machine, key: string) { return snapshotsOf(machine).find((snapshot) => snapshotKey(machine, snapshot) === key); }

    // Reads the files of a machine
    async read(machine: Machine, { snapshots = true } = {}): Promise<RVMFile[]> {
        if (machine.contents) return machine.contents.filter(({ path }) => snapshots || !path.startsWith(snapshotFolder));
        if (!machine.isShowcase) return storage.readMachine(machine.id, (path) => snapshots || path !== snapshotFolder);
        return Promise.all(machine.files!.filter((path) => snapshots || !path.startsWith(snapshotFolder)).map(async (path) =>
            ({ path, data: await this.readFile(machine, path) })));
    }

    async readFile(machine: Machine, path: string) {
        if (machine.isShowcase) return fetchBytes(folderOf(machine) + path.split('/').map(encodeURIComponent).join('/'));
        return new Uint8Array(await (await storage.readMachineFile(machine.id, path)).arrayBuffer());
    }

    // Returns the address of the screenshot, or an empty string. The caller has to revoke 'blob:' addresses.
    async screenshot(machine: Machine, snapshot?: Snapshot) {
        const { screenshot } = snapshot ?? machine.manifest;
        if (!screenshot) return '';
        const path = (snapshot ? snapshotFolder : 'workspace/') + screenshot;
        if (machine.isShowcase) return addressOf(folderOf(machine) + path);
        try { return URL.createObjectURL(await storage.readMachineFile(machine.id, path)); } catch { return ''; }
    }

    // Adds a machine and selects it
    private async add(manifest: Manifest, files: Iterable<RVMFile> | AsyncIterable<RVMFile>) {
        const { id } = await storage.createMachine(manifest, files);
        storage.requestPersistence().catch(() => { });
        await this.changed();
        return this.selected = `#/machine/${encodeURIComponent(id)}`;
    }

    // Creates a machine with the given disks. Returns its key.
    create(files: File[]) {
        return this.perform(async () => {
            const machine = await machineFromFiles(files);
            return this.add(machine.manifest, machine.files);
        });
    }

    // Creates a machine without any media. Returns its key.
    createEmpty(spec: Spec) {
        return this.perform(async () => {
            const machine = await emptyMachine(spec);
            return this.add(machine.manifest, machine.files);
        });
    }

    // Suggests a name for a new machine. Adds a number if it is taken ('C64', 'C64-2', ...).
    suggestName(base: string) {
        const names = new Set(this.machines.map((m) => m.manifest.name.toLowerCase()));
        let name = base;
        for (let nr = 2; names.has(name.toLowerCase()); nr++) name = `${base}-${nr}`;
        return name;
    }

    // Adds a number if one of the user's machines has the same name
    private uniqueName(base: string) {
        const names = new Set(this.machines.filter((m) => !m.isShowcase).map((m) => m.manifest.name));
        let name = base;
        for (let nr = 2; names.has(name); nr++) name = `${base} ${nr}`;
        return name;
    }

    // Copies machines from folders or archives into the library
    async import(items: Item[]) {
        const errors: string[] = [];
        for (const item of items) {
            try {
                for (const { manifest, files } of await readMachines(item)) {
                    await this.add({ ...manifest, name: this.uniqueName(manifest.name) }, files);
                }
            } catch (e) {
                errors.push((e as Error).message);
            }
        }
        if (errors.length > 0) this.error = errors.join('\n');
    }

    // Saves a machine as an archive on the user's computer
    export(machine: Machine) {
        return this.perform(async () => {
            const { name, data } = await exportMachine(machine.manifest, await this.read(machine));
            saveFile(name, data);
        });
    }

    // Saves a machine for the player, which neither needs nor shows the snapshots. The latest one provides the picture.
    exportForPlayer(machine: Machine) {
        return this.perform(async () => {
            const manifest: Manifest = { ...machine.manifest, snapshots: [] };
            const files = (await this.read(machine, { snapshots: false })).filter(({ path }) => path !== manifestFile);
            const picture = snapshotsOf(machine).find(({ screenshot }) => screenshot)?.screenshot;
            if (!manifest.screenshot && picture) {
                manifest.screenshot = picture;
                files.push({ path: 'workspace/' + picture, data: await this.readFile(machine, snapshotFolder + picture) });
            }
            const { data } = await exportMachine(manifest, [{ path: manifestFile, data: writeManifest(manifest) }, ...files]);

            // The name becomes a part of an address, where characters such as '#' have a meaning
            const name = manifest.name.normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^\w.]+/g, '-').replace(/^[-.]+|[-.]+$/g, '');
            saveFile(`${name || 'machine'}.rvm.zip`, data);
        });
    }

    // Returns the setup script of a machine and the paths of all files
    async describe(machine: Machine, script: string) {
        const [file, paths] = await Promise.all([storage.readMachineFile(machine.id, script), storage.listFiles(machine.id)]);
        return { script: await file.text(), paths };
    }

    // Updates files of a machine. Throws an exception if this fails.
    async update(machine: Machine, files: RVMFile[], removed: string[]) {
        await storage.updateMachine(machine.id, () => ({ files, removed }));
        await this.changed();
    }

    // Adds a snapshot, and deletes the oldest ones if there are more than 'capacity'. Throws an exception if this fails.
    async addSnapshot(machine: Machine, snapshot: Snapshot, files: RVMFile[], capacity: number) {
        await storage.updateMachine(machine.id, ({ snapshots = [] }) => {
            const all = [snapshot, ...snapshots].sort((a, b) => b.created - a.created);
            const surplus = new Set(all.filter((s) => s !== snapshot).slice(Math.max(0, capacity - 1)));
            return { files, manifest: { snapshots: all.filter((s) => !surplus.has(s)) }, removed: [...surplus].flatMap(snapshotFiles) };
        });
        this.expanded[machine.key] = true;
        await this.changed();
    }

    renameSnapshot(machine: Machine, snapshot: Snapshot, name: string) {
        return this.perform(async () => {
            name = name.trim();
            if (!isWritable(machine) || !name || name === snapshotName(snapshot)) return;
            await storage.updateMachine(machine.id, ({ snapshots = [] }) => ({ manifest: {
                snapshots: snapshots.map((s) => s.binary === snapshot.binary ? { ...s, name, modified: now() } : s)
            } }));
            await this.changed();
        });
    }

    removeSnapshot(machine: Machine, snapshot: Snapshot) {
        return this.perform(async () => {
            if (!isWritable(machine)) return;
            if (this.selected === snapshotKey(machine, snapshot)) this.selected = this.neighbor(1) ?? this.neighbor(-1) ?? machine.key;
            await storage.updateMachine(machine.id, ({ snapshots = [] }) => ({
                manifest: { snapshots: snapshots.filter((s) => s.binary !== snapshot.binary) }, removed: snapshotFiles(snapshot)
            }));
            await this.changed();
        });
    }

    // A clone of a showcase is an ordinary machine
    clone(machine: Machine) {
        return this.perform(async () => {
            const { meta, readOnly, ...manifest } = machine.manifest;
            const name = this.uniqueName(manifest.name + ' Copy');
            const files = (await this.read(machine)).filter((file) => file.path !== manifestFile);
            return this.add({ ...manifest, name, modified: now(), generation: (manifest.generation ?? 0) + 1 } as Manifest, files);
        });
    }

    rename(machine: Machine, name: string) {
        return this.perform(async () => {
            name = name.trim();
            if (!isWritable(machine) || !name || name === machine.manifest.name) return;
            await storage.updateMachine(machine.id, () => ({ manifest: { name } }));
            await this.changed();
        });
    }

    remove(machine: Machine) {
        return this.perform(async () => {
            if (machine.isShowcase) return;
            await storage.deleteMachine(machine.id);
            await this.changed();
        });
    }

    // Selects the next (1) or previous (-1) item. A snapshot is followed by the next one of the same machine.
    step(delta: 1 | -1) {
        const next = this.neighbor(delta);
        if (next) this.selected = next;
    }

    // Returns the key of the item selected by step(), or undefined
    neighbor(delta: 1 | -1) {
        const { current, currentSnapshot } = this;
        if (current && currentSnapshot) return this.next(snapshotsOf(current).map((s) => snapshotKey(current, s)), delta);
        return this.next(this.sections.flatMap((section) => section.machines.map((m) => m.key)), delta);
    }

    // Moves through the machines and the visible snapshots
    walk(delta: 1 | -1) {
        const next = this.next(this.sections.flatMap((section) => section.machines.flatMap((m) =>
            [m.key, ...this.expanded[m.key] ? snapshotsOf(m).map((s) => snapshotKey(m, s)) : []])), delta);
        if (next) this.selected = next;
    }

    private next(keys: string[], delta: 1 | -1): string | undefined {
        const pos = keys.indexOf(this.selected);
        return pos < 0 ? keys.at(delta > 0 ? 0 : -1) : keys[pos + delta];
    }
}

export const library = new Library();
