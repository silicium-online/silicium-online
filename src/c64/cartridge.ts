// Turns programs into cartridges, which start on their own (see ProgramCartridge.h)

// The first page of the cartridge. It waits until BASIC is ready, copies the program into the memory, and types RUN.
// The assembler source is located in the emulator. The addresses of the program are filled in below.
const loader =
    '0f800f80c3c2cd383001083412000078a2ff9ad88e16d0e8bd00809d00c0e8d0f74c24c0a9808d00de2084ff2087ff20' +
    '8aff2081ffad14038d0dc0ad15038d0ec0a94f8d1403a9c08d1503586c00a0a5ccd073ad0dc08d1403ad0ec08d1503a2' +
    '00a0008e00de84fba98185fcad09c085fdad0ac085feb1fb91fde6fbd010e6fca5fcc9a0d008a98085fce88e00dee6fd' +
    'd002e6fea5fdcd0bc0d0dba5fecd0cc0d0d4a9808d00dea5fda6fe852d862e852f863085318632a203bdc9c09d7702ca' +
    '10f7a90485c66c0dc052554e0d';

const pageSize = 0x100;
const bankSize = 0x2000;
const headerSize = 0x40;
const packetSize = 0x10 + bankSize;

const ascii = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0));

// Creates a Magic Desk cartridge (CRT file) from a PRG or P00 file. Returns undefined if the program is not
// located at the start of the BASIC memory, or if it is too long.
export function programCartridge(name: string, file: Uint8Array): Uint8Array<ArrayBuffer> | undefined {

    // A P00 file is a PRG file with a header of 26 bytes
    const isP00 = file.length >= 26 && ascii('C64File').every((byte, i) => file[i] === byte);
    const prg = isP00 ? file.subarray(26) : file;

    // The first two bytes are the load address
    const program = prg.subarray(2);
    const addr = prg[0] | prg[1] << 8;
    const end = addr + program.length;
    if (program.length === 0 || addr !== 0x0801 || end > 0xA000) return;

    // Assemble the ROM (32 KB or 64 KB)
    const rom = new Uint8Array(pageSize + program.length <= 4 * bankSize ? 4 * bankSize : 8 * bankSize).fill(0xFF);
    rom.set(loader.match(/../g)!.map((byte) => parseInt(byte, 16)));
    rom.set(program, pageSize);
    rom.set([addr & 0xFF, addr >> 8, end & 0xFF, end >> 8], 0x09);

    // Write the file header
    const banks = rom.length / bankSize;
    const crt = new Uint8Array(headerSize + banks * packetSize);
    crt.set(ascii('C64 CARTRIDGE   '));
    crt[0x13] = headerSize;
    crt[0x14] = 1;                              // Version 1.0
    crt[0x17] = 19;                             // Hardware type (Magic Desk)
    crt[0x19] = 1;                              // Game line
    crt.set(ascii(name.replace(/[^ -~]/g, '?').slice(0, 31).toUpperCase()), 0x20);

    // Write the chip packets
    for (let i = 0; i < banks; i++) {
        const pos = headerSize + i * packetSize;
        crt.set(ascii('CHIP'), pos);
        crt.set([packetSize >> 8, packetSize & 0xFF], pos + 0x06);
        crt[pos + 0x0B] = i;                    // Bank number
        crt[pos + 0x0C] = 0x80;                 // Load address
        crt[pos + 0x0E] = bankSize >> 8;
        crt.set(rom.subarray(i * bankSize, (i + 1) * bankSize), pos + 0x10);
    }
    return crt;
}
