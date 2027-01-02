// Keeps track of the media in the drives and ports, and writes them into the machine when it is closed.
//
// The workspace contains the media the machine starts with. The files in the media folder are the originals of the
// user. They never change, but new ones are added.

import type { RVMFile } from '../hub/rvm';
import { stripIllegalCharacters } from '../hub/rvm';
import { crc32 } from '../hub/zip';
import { findMedia, replaceMedia, scriptFile, type MediaChange, type MediaFormat, type Medium } from './script';

// What a snapshot remembers about a medium. Older versions of this page have stored 'kept' in place of the id. It is set
// if the medium was the one the machine starts with.
export type MediumInfo = { name: string, id?: string, kept?: boolean };

type Inserted = { id: string, name: string, data?: Uint8Array, source?: Medium };

const folder = 'media/';

// Identifies the contents of a file
const idOf = (data: Uint8Array) => `${data.length}-${crc32(data)}`;

// Returns a path in the media folder that is not in use. 'taken' contains the lowercase names.
export function mediaPath(name: string, taken: Set<string>) {
    const [, base, suffix] = (stripIllegalCharacters(name).replace(/^\.+/, '') || 'disk').match(/^(.*?)(\.[^.]*)?$/)!;
    let path = base + (suffix ?? '');
    for (let nr = 2; taken.has(path.toLowerCase()); nr++) path = `${base} ${nr}${suffix ?? ''}`;
    taken.add(path.toLowerCase());
    return folder + path;
}

// A slot is a drive or a port, such as 'df0', 'drive8', or 'cartridge'
export class InsertedMedia {

    private stored = new Map<string, Inserted>();       // The media the machine starts with
    private current = new Map<string, Inserted>();
    private known = new Map<string, Medium>();          // Finds the media of a snapshot

    // 'defaultName' returns the name of a medium nobody knows
    constructor(private format: MediaFormat, files: RVMFile[], private defaultName: (slot: string) => string) {

        const script = new TextDecoder().decode(files.find(({ path }) => path === scriptFile)?.data);
        for (const { slot, path } of findMedia(script.split('\n'), format.pattern)) {

            // Hard drives can't be replaced
            if (slot.startsWith('hd')) continue;
            const data = files.find((file) => file.path === path)?.data;
            this.stored.set(slot, this.remember({ id: data ? idOf(data) : `script:${path}`, name: defaultName(slot), data }));
        }
        this.current = new Map(this.stored);
    }

    private remember(medium: Inserted) {
        const { id, name, data } = medium;
        if (data) this.known.set(id, { name, data });
        return medium;
    }

    // 'source' is the file of the user if it had to be unpacked
    insert(slot: string, { name, data }: Medium, source?: Medium) {
        this.current.set(slot, this.remember({ id: idOf(data), name, data, source: source ?? { name, data } }));
    }

    // Checks if a medium is the one in a slot
    holds(slot: string, { data }: Medium) {
        const medium = this.current.get(slot);
        return !!medium && (medium.source?.data === data || medium.id === idOf(data));
    }

    remove(slot: string) { this.current.delete(slot); }

    // The slots that have to be saved
    get changed() {
        return [...new Set([...this.stored.keys(), ...this.current.keys()])]
            .filter((slot) => this.stored.get(slot)?.id !== this.current.get(slot)?.id);
    }

    // Describes the media for a snapshot
    describe(slots: string[]): Record<string, MediumInfo> {
        return Object.fromEntries(slots.map((slot) => {
            const { name, id } = this.current.get(slot) ?? { name: this.defaultName(slot) };
            return [slot, { name, id }];
        }));
    }

    // Finds out which medium has been inserted by a snapshot. Returns its name. 'media' are the files in the media
    // folder. 'read' exports the medium from the emulator.
    restore(slot: string, info: MediumInfo | undefined, media: Medium[], read: () => Medium) {
        const stored = this.stored.get(slot);
        const name = info?.name ?? this.defaultName(slot);
        const id = info?.id ?? (info?.kept && stored ? stored.id : idOf(read().data));
        const file = this.known.get(id) ?? media.find(({ data }) => id === idOf(data));
        this.current.set(slot, { id, name: file?.name ?? name, data: file?.data });
        return name;
    }

    // Collects everything that has to be saved. 'modified' are the slots with modified disks. 'read' exports a medium.
    collect(modified: string[], read: (slot: string) => Medium): MediaChange[] {
        const { changed } = this;
        return [...new Set([...changed, ...modified])].map((slot) => {
            const medium = this.current.get(slot);
            const isNew = changed.includes(slot);
            if (!medium && !modified.includes(slot)) return { slot, isNew };
            const file = medium?.data && !modified.includes(slot) ? { name: medium.name, data: medium.data } : read(slot);
            return { slot, isNew, file };
        });
    }

    // Computes which files have to be written and removed. 'media' are the files in the media folder. 'readFile' returns
    // a file of the machine. The result contains the files that have been added to the media folder.
    async store(script: string, paths: string[], changes: MediaChange[], media: Medium[], readFile: (path: string) => Promise<Uint8Array>) {

        const result = replaceMedia(script, paths, changes, this.format);
        const added: Medium[] = [];
        const ids = new Set<string>();
        if (changes.some(({ isNew }) => isNew)) {
            for (const { name, data } of media) {
                ids.add(idOf(data));

                // The workspace contains the unpacked file. Damaged files can't be in use.
                const file = await this.format.unpack?.(name, data).catch(() => undefined);
                if (file) ids.add(idOf(file.data));
            }
        }
        const taken = new Set(paths.filter((path) => path.startsWith(folder)).map((path) => path.slice(folder.length).toLowerCase()));

        const add = ({ name, data }: Medium) => {
            const id = idOf(data);
            if (ids.has(id)) return;
            ids.add(id);
            added.push({ name: mediaPath(name, taken).slice(folder.length), data });
        };

        // Keep the medium that has been replaced, because it may contain changes that exist nowhere else
        for (const { slot, path } of result.replaced) {
            const file = path.slice(path.lastIndexOf('/') + 1), suffix = file.match(/\.[^.]*$/)?.[0] ?? '';
            const name = this.stored.get(slot)?.name ?? this.defaultName(slot);
            add({ name: this.format.keepsNames ? file : name.endsWith(suffix) ? name : name + suffix, data: await readFile(path) });
        }

        // Keep the files of the user, so that they can be chosen in the menu later on
        for (const { slot, isNew } of changes) {
            const source = isNew && this.current.get(slot)?.source;
            if (source) add(source);
        }
        return { ...result, files: [...added.map(({ name, data }) => ({ path: folder + name, data })), ...result.files], added };
    }

    // Called when the changes have been saved
    markAsSaved(changes: MediaChange[]) {
        for (const { slot, file } of changes) {
            if (slot.startsWith('hd')) continue;
            if (!file) {
                this.stored.delete(slot);
                continue;
            }
            const medium = this.remember({ id: idOf(file.data), name: this.current.get(slot)?.name ?? file.name, data: file.data });
            this.stored.set(slot, medium);
            this.current.set(slot, medium);
        }
    }
}
