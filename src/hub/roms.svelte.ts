// The ROMs of the user. They are stored by the browser and never leave the computer.
//
// Each ROM consists of two files: <checksum>.rom and <checksum>.json, which describes it.

import { deleteFile, readFile, requestPersistence, romsFolder, writeFile } from './storage';
import { encode, type Platform } from './rvm';

export type RomInfo = {
    crc: string,
    platform: Platform,
    ext: boolean,               // An extension ROM
    title: string,
    revision: string,
    released: string,
    vendor: string,
    type: string
};

class RomLibrary {

    roms = $state.raw<RomInfo[]>([]);
    warning = $state('');                   // Shown in the status bar if the ROMs can't be read
    damaged = $state(0);                    // The number of ROMs whose description can't be read

    private readonly channel = new BroadcastChannel('roms');

    // Resolved as soon as the list is complete
    readonly ready: Promise<void>;

    constructor() {

        this.ready = this.refresh();

        // Another tab has added or removed a ROM
        this.channel.onmessage = () => this.refresh();
    }

    private async refresh() {

        const roms: RomInfo[] = [];
        let warning = '', damaged = 0;
        try {
            const folder = await romsFolder();
            for await (const name of folder.keys()) {
                if (!name.endsWith('.json')) continue;
                try {
                    roms.push(JSON.parse(await (await readFile(folder, name)).text()));
                } catch (e) {
                    console.warn(name, e);
                    damaged++;
                }
            }
        } catch (e) {
            console.warn(e);
            warning = (e as Error).message;
        }
        this.warning = warning;
        this.damaged = damaged;

        this.roms = roms.sort((a, b) => romName(a).localeCompare(romName(b), undefined, { numeric: true }));
    }

    async read(info: RomInfo) {
        return new Uint8Array(await (await readFile(await romsFolder(), `${info.crc}.rom`)).arrayBuffer());
    }

    async add(info: RomInfo, data: Uint8Array) {

        if (this.roms.some(({ crc }) => crc === info.crc)) return;
        const folder = await romsFolder();
        await writeFile(folder, `${info.crc}.rom`, data);
        await writeFile(folder, `${info.crc}.json`, encode(JSON.stringify(info)));      // Makes the ROM visible
        requestPersistence().catch(() => { });
        await this.changed();
    }

    // Machines keep their ROMs, because each one has a copy of its own
    async remove(info: RomInfo) {
        const folder = await romsFolder();
        await deleteFile(folder, `${info.crc}.json`);
        await deleteFile(folder, `${info.crc}.rom`);
        await this.changed();
    }

    private async changed() {
        this.channel.postMessage('changed');
        await this.refresh();
    }
}

export const romName = ({ title, revision }: RomInfo) => revision ? `${title} (${revision})` : title;
export const romLibrary = new RomLibrary();
