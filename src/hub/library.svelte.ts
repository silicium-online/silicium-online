// The list of all machines: the ones of the user, and the showcases

import { fetchBytes } from '../emulator/core';
import * as storage from './storage';
import { machineFromFiles } from './factory';
import { exportMachine, readMachines, type Item } from './transfer';
import { saveFile } from '../emulator/files';
import { preferences } from '../preferences.svelte';
import { manifestFile, now, type Manifest, type Platform, type RVMFile } from './rvm';

export type Machine = {
    key: string,                // Identifies the machine, and is its address in the page
    id: string,
    isShowcase: boolean,
    manifest: Manifest,
    files?: string[]            // Only known for showcases
};

export type Section = { id: Platform | 'ALL', title: string, machines: Machine[] };

// The platforms with an emulator that runs in the browser
const supported: Platform[] = ['AMIGA'];
export const canStart = (machine: Machine) => supported.includes(machine.manifest.platform);
export const isWritable = (machine: Machine) => !machine.isShowcase && !machine.manifest.readOnly;

const titles: [Platform, string][] = [['C64', 'COMMODORE 64'], ['AMIGA', 'COMMODORE AMIGA'], ['ATARI2600', 'ATARI 2600']];

const folderOf = (machine: Machine) => `showcases/${machine.id}.rvm/`;

class Library {

    machines = $state.raw<Machine[]>([]);
    selected = $state('');                      // The key of the selected machine
    error = $state('');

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

    readonly sections: Section[] = $derived((preferences.general.sortMode.startsWith('platform')
        ? titles.map(([id, title]) => ({ id, title, machines: this.sorted.filter((m) => m.manifest.platform === id) }))
        : [{ id: 'ALL' as const, title: 'VIRTUAL MACHINES', machines: this.sorted }])
        .filter((section) => section.machines.length > 0));

    readonly current = $derived(this.sorted.find((m) => m.key === this.selected));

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
        try { stored = await storage.listMachines(); } catch (e) { console.warn(e); }

        this.machines = [...this.showcases, ...stored.map(({ id, manifest }) =>
            ({ key: `#/machine/${encodeURIComponent(id)}`, id, manifest, isShowcase: false }))];
        if (!this.current) this.selected = '';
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

    // Reads all files of a machine
    async read(machine: Machine): Promise<RVMFile[]> {
        if (!machine.isShowcase) return storage.readMachine(machine.id);
        return Promise.all(machine.files!.map(async (path) =>
            ({ path, data: await fetchBytes(folderOf(machine) + path.split('/').map(encodeURIComponent).join('/')) })));
    }

    // Returns the address of the screenshot, or an empty string. The caller has to revoke 'blob:' addresses.
    async screenshot(machine: Machine) {
        const { screenshot } = machine.manifest;
        if (!screenshot) return '';
        const path = 'workspace/' + screenshot;
        if (machine.isShowcase) return new URL(folderOf(machine) + path, document.baseURI).href;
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

    // Returns the setup script of a machine and the paths of all files
    async describe(machine: Machine, script: string) {
        const [file, paths] = await Promise.all([storage.readMachineFile(machine.id, script), storage.listFiles(machine.id)]);
        return { script: await file.text(), paths };
    }

    // Updates files of a machine. Throws an exception if this fails.
    async update(machine: Machine, files: RVMFile[], removed: string[]) {
        await storage.updateMachine(machine.id, files, removed);
        await this.changed();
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
            const { manifest } = machine;
            await storage.saveManifest(machine.id, { ...manifest, name, modified: now(), generation: (manifest.generation ?? 0) + 1 });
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

    // Selects the next (1) or previous (-1) machine
    step(delta: 1 | -1) {
        const next = this.neighbor(delta);
        if (next) this.selected = next.key;
    }

    neighbor(delta: 1 | -1) {
        const list = this.sections.flatMap((section) => section.machines);
        const pos = list.findIndex((m) => m.key === this.selected);
        return pos < 0 ? list.at(delta > 0 ? 0 : -1) : list[pos + delta];
    }
}

export const library = new Library();
