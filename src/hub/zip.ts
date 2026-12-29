// Reads and writes ZIP archives. The compression itself is a part of the browser.

export type ZipEntry = { path: string, read: () => Promise<Uint8Array> };

const maxFileSize = 1024 * 1024 * 1024;

const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n;
});

export function crc32(data: Uint8Array) {
    let crc = ~0;
    for (let i = 0; i < data.length; i++) crc = crcTable[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
    return ~crc >>> 0;
}

const bytesOf = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());
const viewOf = async (blob: Blob) => new DataView(await blob.arrayBuffer());

// Tells if a file is a ZIP archive, whatever its name is
export async function isZip(file: Blob) {
    const magic = await bytesOf(file.slice(0, 4));
    return magic[0] === 0x50 && magic[1] === 0x4b && (magic[2] === 3 && magic[3] === 4 || magic[2] === 5 && magic[3] === 6);
}

// Older archives don't tell how the names are encoded
function decodeName(bytes: Uint8Array) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('latin1').decode(bytes); }
}

// Unpacks a file, but never more than the archive has announced
async function inflate(blob: Blob, size: number) {
    const result = new Uint8Array(size);
    const reader = blob.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    let pos = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (pos + value.length > size) {
            await reader.cancel();
            throw new Error();
        }
        result.set(value, pos);
        pos += value.length;
    }
    if (pos !== size) throw new Error();
    return result;
}

// Lists the files of an archive. They are unpacked when they are read.
export async function openZip(file: File): Promise<ZipEntry[]> {

    const damaged = () => new Error(`${file.name} is damaged.`);

    // The archive ends with a record that tells where the table of contents is
    const tailStart = Math.max(0, file.size - 65557);
    const tail = await viewOf(file.slice(tailStart));
    let end = tail.byteLength - 22;
    while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw damaged();

    const count = tail.getUint16(end + 10, true);
    const size = tail.getUint32(end + 12, true);
    const start = tail.getUint32(end + 16, true);
    if (count === 0xffff || start === 0xffffffff) throw new Error(`${file.name} is too large.`);
    if (start + size > tailStart + end) throw damaged();

    const table = await viewOf(file.slice(start, start + size));
    const entries: ZipEntry[] = [];

    for (let i = 0, p = 0; i < count; i++) {

        if (p + 46 > size || table.getUint32(p, true) !== 0x02014b50) throw damaged();
        const system = table.getUint8(p + 5);
        const flags = table.getUint16(p + 8, true);
        const method = table.getUint16(p + 10, true);
        const crc = table.getUint32(p + 16, true);
        const packed = table.getUint32(p + 20, true);
        const unpacked = table.getUint32(p + 24, true);
        const nameLength = table.getUint16(p + 28, true);
        const mode = system === 3 ? table.getUint16(p + 40, true) : 0;
        const offset = table.getUint32(p + 42, true);
        if (p + 46 + nameLength > size) throw damaged();

        let path = decodeName(new Uint8Array(table.buffer, p + 46, nameLength));
        if (system === 0) path = path.replaceAll('\\', '/');
        p += 46 + nameLength + table.getUint16(p + 30, true) + table.getUint16(p + 32, true);

        // Skip folders and symbolic links
        if (path.endsWith('/') || (mode & 0xf000) === 0xa000) continue;

        entries.push({ path, read: async () => {

            if (flags & 1) throw new Error(`${file.name} is protected by a password.`);
            if (method !== 0 && method !== 8) throw new Error(`${file.name} uses an unknown compression method.`);
            if (unpacked > maxFileSize) throw new Error(`${path} is too large.`);

            // The names in the header of the file may have a different length
            const header = await viewOf(file.slice(offset, offset + 30));
            if (header.byteLength < 30 || header.getUint32(0, true) !== 0x04034b50) throw damaged();
            const pos = offset + 30 + header.getUint16(26, true) + header.getUint16(28, true);
            const data = file.slice(pos, pos + packed);

            const result = await (method === 0 ? bytesOf(data) : inflate(data, unpacked)).catch(() => { throw damaged(); });
            if (result.length !== unpacked || crc32(result) !== crc) throw damaged();
            return result;
        } });
    }
    return entries;
}

// Creates an archive
export async function createZip(files: { path: string, data: Uint8Array }[]): Promise<Blob> {

    const now = new Date();
    const time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1;
    const date = (now.getFullYear() - 1980) << 9 | (now.getMonth() + 1) << 5 | now.getDate();

    const parts: BlobPart[] = [], table: BlobPart[] = [];
    let offset = 0, tableSize = 0;

    for (const file of files) {

        const name = new TextEncoder().encode(file.path);
        const data = new Blob([file.data as Uint8Array<ArrayBuffer>]);
        const deflated = await new Response(data.stream().pipeThrough(new CompressionStream('deflate-raw'))).blob();
        const packed = deflated.size < data.size ? deflated : data;

        // The fields shared by the header of the file and the table of contents
        const fields = new DataView(new ArrayBuffer(26));
        fields.setUint16(0, 20, true);                              // Needs version 2.0
        fields.setUint16(2, 0x800, true);                           // The name is encoded in UTF-8
        fields.setUint16(4, packed === deflated ? 8 : 0, true);
        fields.setUint16(6, time, true);
        fields.setUint16(8, date, true);
        fields.setUint32(10, crc32(file.data), true);
        fields.setUint32(14, packed.size, true);
        fields.setUint32(18, data.size, true);
        fields.setUint16(22, name.length, true);

        const entry = new DataView(new ArrayBuffer(14));
        entry.setUint32(10, offset, true);

        parts.push(new Uint8Array([0x50, 0x4b, 3, 4]), fields, name, packed);
        table.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0]), fields, entry, name);
        offset += 30 + name.length + packed.size;
        tableSize += 46 + name.length;
    }
    if (offset + tableSize >= 0xffffffff || files.length >= 0xffff) throw new Error('The machine is too large.');

    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, tableSize, true);
    end.setUint32(16, offset, true);
    return new Blob([...parts, ...table, end], { type: 'application/zip' });
}
