// Collects what the info view shows about a machine or a snapshot. The hardware is taken from the setup script.

import { bundledRoms } from '../amiga/roms';
import { mediaFormat as amigaMedia } from '../amiga/workspace';
import { mediaFormat as c64Media } from '../c64/workspace';
import { mediaFormat as atariMedia } from '../atari/workspace';
import { findMedia, resolveRom, scriptFile, settingOf } from '../emulator/script';
import { library, snapshotsOf, type Machine } from './library.svelte';
import { romLibrary, romName } from './roms.svelte';
import { snapshotFiles, snapshotName, type Platform, type Snapshot } from './rvm';
import * as storage from './storage';
import { crc32 } from './zip';
import { commit, version } from '../version';

export type Row = [name: string, value: string];

const platformNames: Record<Platform, string> = { AMIGA: 'Commodore Amiga', C64: 'Commodore 64', ATARI2600: 'Atari 2600' };
const formats = { AMIGA: amigaMedia, C64: c64Media, ATARI2600: atariMedia };

const slotNames: Record<string, string> = { drive8: 'Drive 8', drive9: 'Drive 9', datasette: 'Datasette', expansion: 'Cartridge', cartridge: 'Cartridge' };
const slotName = (slot: string) => slotNames[slot] ?? slot.toUpperCase();

const date = (time: number) => new Date(time * 1000).toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' });

export function sizeText(bytes: number) {
    const units = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    let unit = 0;
    for (; bytes >= 1024 && unit < units.length - 1; unit++) bytes /= 1024;
    return `${bytes.toLocaleString(undefined, { maximumFractionDigits: bytes < 10 && unit > 1 ? 1 : 0 })} ${units[unit]}`;
}

//
// Hardware
//

// The models a script selects with the command 'init' (see Amiga::presetOptions). The memory is given in KB. Without this
// command, the emulators start as an Amiga 2000 and a C64 II.
const amigaPresets: Record<string, { cpu: string, agnus: string, chip: number, slow?: number, mobo?: number }> = {
    A500:  { cpu: '68000', agnus: 'OCS', chip: 512, slow: 512 },
    A1000: { cpu: '68000', agnus: 'OCS_OLD', chip: 512, slow: 512 },
    A2000: { cpu: '68000', agnus: 'ECS_1MB', chip: 512, slow: 512 },
    A500P: { cpu: '68000', agnus: 'ECS_2MB', chip: 1024 },
    A600:  { cpu: '68000', agnus: 'ECS_2MB', chip: 1024 },
    A1200: { cpu: '68EC020', agnus: 'AGA', chip: 2048 },
    A3000: { cpu: '68030', agnus: 'ECS_2MB', chip: 1024, mobo: 1024 },
    A4000: { cpu: '68EC030', agnus: 'AGA', chip: 2048, mobo: 2048 },
    CDTV:  { cpu: '68000', agnus: 'ECS_1MB', chip: 1024 },
    CD32:  { cpu: '68EC020', agnus: 'AGA', chip: 2048 }
};

const amigaNames: Record<string, string> = {
    A500: 'Amiga 500', A1000: 'Amiga 1000', A2000: 'Amiga 2000', A2000A: 'Amiga 2000', A2000B: 'Amiga 2000', A500P: 'Amiga 500+',
    A600: 'Amiga 600', A1200: 'Amiga 1200', A3000: 'Amiga 3000', A4000: 'Amiga 4000', CDTV: 'CDTV', CD32: 'CD32'
};

const chipsets: Record<string, string> = { OCS_OLD: 'OCS', OCS: 'OCS', ECS_1MB: 'ECS (1 MB Agnus)', ECS_2MB: 'ECS (2 MB Agnus)', AGA: 'AGA' };

// The video chip tells the models of the C64 apart
const c64Models: Record<string, string> = {
    PAL_OLD: 'PAL_6569_R1', PAL: 'PAL_6569_R3', PAL_II: 'PAL_8565', NTSC_OLD: 'NTSC_6567_R56A', NTSC: 'NTSC_6567', NTSC_II: 'NTSC_8562'
};
const c64Names: Record<string, string> = {
    PAL_6569_R1: 'Early C64', PAL_6569_R3: 'C64', PAL_8565: 'C64 II', NTSC_6567_R56A: 'Early C64', NTSC_6567: 'C64', NTSC_8562: 'C64 II'
};

// Finds the last value of all settings, and the model selected by the command 'init', which resets them
function parse(script: string) {
    const settings = new Map<string, string>();
    let preset = '';
    for (const line of script.split('\n')) {
        const model = line.match(/^\s*(?:try\s*\{\s*)?(?:amiga|c64)\s+init\s+(\w+)/i)?.[1];
        if (model) {
            preset = model.toUpperCase();
            settings.clear();
        }
        const setting = settingOf(line);
        if (setting) settings.set(setting, line.match(/\bset\s+[\w.]+\s+\{?\s*([\w.-]+)/i)?.[1] ?? '');
    }
    return { preset, get: (name: string) => settings.get(name) };
}

function amigaHardware(script: string): Row[] {

    const { preset, get } = parse(script);
    const model = amigaPresets[preset] ? preset : 'A2000';
    const { cpu, agnus, chip, slow = 0, mobo = 0 } = amigaPresets[model];
    const memory = ([['Chip', 'CHIP_RAM', chip], ['Slow', 'SLOW_RAM', slow], ['Fast', 'FAST_RAM', 0], ['Motherboard', 'MOBO_RAM', mobo], ['Z3', 'Z3_RAM', 0]] as const)
        .map(([name, setting, value]) => ({ name, size: Number(get(`mem ${setting}`) ?? value) }))
        .filter(({ size }) => size > 0);
    const board = get('motherboard MODEL') ?? model;
    const revision = get('agnus REVISION') ?? agnus;

    return [
        ['Model', amigaNames[board] ?? board],
        ['Processor', get('cpu REVISION') ?? cpu],
        ['Chipset', chipsets[revision] ?? revision],
        ['Memory', memory.map(({ name, size }) => `${sizeText(size * 1024)} ${name} RAM`).join(', ')]
    ];
}

function c64Hardware(script: string): Row[] {
    const { preset, get } = parse(script);
    const chip = get('vic REVISION') ?? c64Models[preset] ?? c64Models.PAL_II;
    return [['Model', c64Names[chip] ?? chip], ['TV Standard', chip.startsWith('NTSC') ? 'NTSC' : 'PAL']];
}

function atariHardware(script: string): Row[] {
    const { get } = parse(script);
    return [['TV Standard', get('tia AUTO_DETECT') === 'false' ? get('tia REVISION') ?? 'NTSC' : 'Automatic']];
}

const hardware = { AMIGA: amigaHardware, C64: c64Hardware, ATARI2600: atariHardware };

//
// ROMs and media
//

const romPattern = /^\s*(?:try\s*\{\s*)?mem\s+load\s+(openroms|(?:rom|wom|ext)\s+(.+?))\s*\}?\s*(?:#.*)?$/i;

const fileName = (path: string) => path.split('/').at(-1)!;

// Machines without a ROM use the free replacements
function romNames(script: string, platform: Platform): string {

    if (platform === 'ATARI2600') return '';
    const names = script.split('\n').flatMap((line) => {
        const [, kind, argument] = line.match(romPattern) ?? [];
        if (!kind) return [];
        if (!argument) return ['Open ROMs'];
        const file = fileName(resolveRom(argument));
        const crc = argument.match(/^crc=(\w+)/i)?.[1].toUpperCase();
        const free = bundledRoms.find(({ rom, ext }) => [rom, ext].some((part) => part && (part.crc === crc || fileName(part.path) === file)));
        const own = romLibrary.roms.find((rom) => rom.crc.toUpperCase() === crc);
        return [free?.name ?? (own ? romName(own) : crc ? `Unknown ROM (${crc})` : file)];
    });
    return [...new Set(names)].join('\n') || (platform === 'AMIGA' ? 'AROS' : 'Open ROMs');
}

// The ROMs of a machine, except the free ones that are known
export async function originalRoms(machine: Machine) {
    const [data] = await Promise.all([library.readFile(machine, scriptFile), romLibrary.ready]);
    const free = ['', 'AROS', 'Open ROMs', ...bundledRoms.map(({ name }) => name)];
    return romNames(new TextDecoder().decode(data), machine.manifest.platform).split('\n').filter((name) => !free.includes(name));
}

// The workspace contains a copy of each medium that is named after its drive. Finds the file of the user it was made from.
async function originalName(machine: Machine, file: storage.FileEntry, originals: storage.FileEntry[]) {

    const candidates = originals.filter(({ size }) => size === file.size);
    if (candidates.length === 0 || file.size > 16 * 1024 * 1024) return fileName(file.path);
    const crc = crc32(await library.readFile(machine, file.path));
    for (const { path } of candidates) {
        if (crc32(await library.readFile(machine, path)) === crc) return fileName(path);
    }
    return fileName(file.path);
}

async function mediaRows(machine: Machine, script: string, files: storage.FileEntry[]): Promise<Row[]> {

    // A drive may be used more than once. The last medium counts.
    const media = new Map(findMedia(script.split('\n'), formats[machine.manifest.platform].pattern).map(({ slot, path }) => [slot, path]));
    const originals = files.filter(({ path }) => path.startsWith('media/'));
    const names = await Promise.all([...media].map(async ([slot, path]): Promise<Row> => {
        const file = files.find((file) => file.path === path);
        return [slotName(slot), !path ? 'Empty disk' : file ? await originalName(machine, file, originals) : fileName(path)];
    }));
    return names.sort(([a], [b]) => a.localeCompare(b));
}

//
// Everything together
//

export type Details = { rows: Row[], script: string };

export async function machineDetails(machine: Machine): Promise<Details> {

    const { manifest, isShowcase } = machine;
    const [files, data] = await Promise.all([isShowcase ? [] : storage.listFileSizes(machine.id), library.readFile(machine, scriptFile), romLibrary.ready]);
    const script = new TextDecoder().decode(data);
    const roms = romNames(script, manifest.platform);
    const media = await mediaRows(machine, script, files);
    const count = files.filter(({ path }) => path.startsWith('media/')).length;

    return { script, rows: [
        ['Name', manifest.name],
        ['Platform', platformNames[manifest.platform]],
        ...hardware[manifest.platform](script),
        ...roms ? [['ROM', roms] satisfies Row] : [],
        ...media,
        ...count > media.length ? [['Media Folder', `${count} files`] satisfies Row] : [],
        ['Snapshots', String(snapshotsOf(machine).length)],
        ['Created', date(manifest.created)],
        ['Modified', date(manifest.modified)],
        ['Size', isShowcase ? 'Included in Silicium Online' : sizeText(files.reduce((sum, { size }) => sum + size, 0))]
    ] };
}

export async function snapshotDetails(machine: Machine, snapshot: Snapshot): Promise<Details> {

    const own = new Set(snapshotFiles(snapshot));
    const files = machine.isShowcase ? [] : (await storage.listFileSizes(machine.id)).filter(({ path }) => own.has(path));

    return { script: '', rows: [
        ['Name', snapshotName(snapshot)],
        ['Machine', machine.manifest.name],
        ['Platform', platformNames[snapshot.platform ?? machine.manifest.platform]],
        ...Object.entries(snapshot.disks ?? {}).map(([slot, { name }]): Row => [slotName(slot), name]),
        ['Created', date(snapshot.created)],
        ...snapshot.modified ? [['Modified', date(snapshot.modified)] satisfies Row] : [],
        ...files.length ? [['Size', sizeText(files.reduce((sum, { size }) => sum + size, 0))] satisfies Row] : []
    ] };
}

// The space all machines, ROMs, and the page itself take up. Not all browsers tell.
export async function storageDetails(): Promise<Row[]> {
    const { usage, quota } = await navigator.storage?.estimate?.().catch(() => undefined) ?? {};
    const isProtected = await navigator.storage?.persisted?.().catch(() => false);
    return [
        ...usage !== undefined ? [['Used', sizeText(usage)] satisfies Row] : [],
        ...usage !== undefined && quota ? [['Available', sizeText(Math.max(0, quota - usage))] satisfies Row] : [],
        ['Protected', isProtected ? 'Yes' : 'No. The browser may delete your machines if it runs out of space. Export the ones you want to keep.']
    ];
}

// The text for a bug report. It is copied to the clipboard and not sent to anybody.
export function report({ rows, script }: Details, storage: Row[]) {
    const list = (rows: Row[]) => rows.map(([name, value]) => `${name}: ${value.replaceAll('\n', ', ')}`).join('\n');
    return [
        `Silicium Online ${version} (${commit})\n${navigator.userAgent}`,
        list(rows), list(storage),
        ...script ? ['Setup script:\n\n```\n' + script.trim() + '\n```'] : []
    ].join('\n\n') + '\n';
}
