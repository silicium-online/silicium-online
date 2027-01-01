// The timing diagram of the logic analyzer (see SiC64LogicView.cpp). The newest sample is located at the right end. Each one
// belongs to a CPU cycle, which is drawn as two columns, one for each clock phase. In the first phase, the VICII accesses the
// bus. In the second one, the bus belongs to the CPU, unless the VICII has taken it away.

import { formatNumber } from '../../emulator/inspector/numbers';
import { sampleCount, type Sample } from '../inspector.svelte';

export const columnCount = 2 * sampleCount;

// The heights of the cycles and of both buses. The channels share the rest.
const headerHeight = 32, busHeight = 30;
export const topHeight = headerHeight + 2 * busHeight;

const accessNames = ['REF', 'IDLE', 'C', 'G', 'P', 'S'];
const accessTexts = ['VICII refresh', 'VICII idle', 'VICII c-access', 'VICII g-access', 'VICII p-access', 'VICII s-access'];
const owners = { none: 0, cpu: 1, vicii: 2 };

export const bitsOf = (probe: number) => probe === 0 ? 0 : probe === 1 ? 8 : 1;

type Diagram = {
    samples: Sample[], probes: number[], columnWidth: number, height: number, showsSymbols: boolean
};

// The rows are the address bus, the data bus, and the channels
function rowsOf({ probes, height }: Diagram) {
    const size = (height - topHeight) / probes.length;
    return [
        { bits: 16, top: headerHeight, size: busHeight }, { bits: 8, top: headerHeight + busHeight, size: busHeight },
        ...probes.map((probe, i) => ({ bits: bitsOf(probe), top: topHeight + i * size, size }))
    ];
}

const isFirst = (column: number) => column % 2 === 0;
const sampleOf = ({ samples }: Diagram, column: number): Sample | undefined => samples[(column >> 1) - (sampleCount - samples.length)];
const phaseOf = (diagram: Diagram, column: number) => sampleOf(diagram, column)?.phases[column % 2];

// Returns -1 if there is no value, for example because nobody uses the bus
function valueOf(diagram: Diagram, row: number, column: number) {
    const sample = sampleOf(diagram, column), phase = phaseOf(diagram, column);
    if (!sample || !phase) return -1;
    if (row >= 2) return sample.values[row - 2];
    return phase.owner === owners.none ? -1 : row ? phase.data : phase.address;
}

// Names the access to the bus, either with the short names or with the long ones
function accessOf(diagram: Diagram, column: number, isLong = false) {
    const sample = sampleOf(diagram, column), phase = phaseOf(diagram, column);
    if (!sample || !phase) return '';
    if (phase.owner === owners.vicii) return (isLong ? accessTexts : accessNames)[phase.access] ?? '';
    if (phase.owner === owners.cpu) return sample.reads ? isLong ? 'CPU read' : 'READ' : isLong ? 'CPU write' : 'WRITE';
    return isFirst(column) || sample.isAvailable ? '' : isLong ? 'CPU wait' : 'WAIT';      // The CPU stops while BA is low
}

const format = (value: number, bits: number) => formatNumber(value, bits > 8 ? 4 : bits > 1 ? 2 : 1);

// Describes the sample at a position of the diagram
export function describe(diagram: Diagram, x: number, y: number) {
    const column = Math.floor(x / diagram.columnWidth);
    const sample = sampleOf(diagram, column);
    if (!sample) return '';
    const row = rowsOf(diagram).findIndex(({ top, size }) => y >= top && y < top + size);
    const value = row < 0 ? -1 : valueOf(diagram, row, column);
    const position = [formatNumber(sample.frame, 0), formatNumber(sample.line, 3), formatNumber(sample.cycle, 3), isFirst(column) ? 'φ1' : 'φ2'].join(':');
    return [position, accessOf(diagram, column, true), value < 0 ? '' : `Value: ${format(value, rowsOf(diagram)[row].bits)}`].filter(Boolean).join('  ');
}

// Draws the part of the diagram that starts at an offset
export function drawLogic(p: CanvasRenderingContext2D, diagram: Diagram, offset: number, width: number, colors: { text: string, line: string, access: string[] }) {

    const { columnWidth: dx, height } = diagram;
    p.clearRect(0, 0, width, height);
    p.save();
    p.translate(-offset, 0);
    p.font = '10px ui-monospace, Menlo, monospace';
    p.textAlign = 'center';
    p.textBaseline = 'middle';

    // Don't start inside of a CPU cycle
    const first = Math.max(0, Math.floor(offset / dx)) & ~1;
    const last = Math.min(columnCount - 1, Math.floor((offset + width) / dx));
    const endOf = (column: number, belongs: (column: number) => boolean) => {
        let end = column + 1;
        while (end < columnCount && belongs(end)) end++;
        return end;
    };
    const sameCycle = (a: number, b: number) => a >> 1 === b >> 1;

    // Text that doesn't fit is cut off, or omitted if nothing would be left
    const charWidth = p.measureText('0').width;
    const write = (text: string, x: number, y: number, space: number) => {
        const count = Math.floor((space - 4) / charWidth);
        if (text.length > count) text = count < 2 ? '' : text.slice(0, count - 1) + '…';
        p.fillText(text, x + space / 2, y);
    };
    const line = (...points: [number, number][]) => {
        p.beginPath();
        points.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y));
        p.stroke();
    };

    // The grid. The clock phases are only separated if there is enough space.
    p.strokeStyle = colors.line;
    p.lineWidth = 0.5;
    for (let i = Math.max(first, 1); i <= last; i++) {
        if (!isFirst(i) && dx < 8) continue;
        p.setLineDash(isFirst(i) ? [] : [1, 2]);
        line([i * dx, 0], [i * dx, height]);
    }
    p.setLineDash([]);

    // The CPU cycles, and who accesses the bus. Accesses of the VICII appear in the colors of the XRay view.
    for (let i = first; i <= last; i++) {
        const sample = sampleOf(diagram, i), phase = phaseOf(diagram, i);
        if (!sample || !phase) continue;
        p.fillStyle = colors.text;
        if (isFirst(i)) write(formatNumber(sample.cycle, 2), i * dx, 8, 2 * dx);
        write(accessOf(diagram, i), i * dx, headerHeight - 7, dx);
        if (phase.owner === owners.vicii) {
            p.fillStyle = colors.access[phase.access] ?? colors.text;
            p.fillRect(i * dx, headerHeight / 2 - 2, dx, 4);
        }
    }

    p.fillStyle = p.strokeStyle = colors.text;
    p.lineWidth = 1.25;
    for (const [row, { bits, top, size }] of rowsOf(diagram).entries()) {

        const value = (column: number) => valueOf(diagram, row, column);
        const middle = top + size / 2, half = bits === 1 ? 8 : 11;
        if (bits === 0) continue;

        if (bits === 1) {
            const level = (value: number) => value < 0 ? middle : value ? middle - half : middle + half;
            p.beginPath();
            for (let i = first; i <= last; i++) {
                p.lineTo(i * dx, level(value(i)));
                p.lineTo((i + 1) * dx, level(value(i)));
            }
            p.stroke();
            continue;
        }

        for (let i = first, next; i <= last; i = next) {

            // Equal values appear once per CPU cycle. Their cells are joined.
            const current = value(i);
            next = endOf(i, (column) => sameCycle(i, column) && value(column) === current);
            const left = i * dx, right = next * dx;
            if (current < 0) { line([left, middle], [right, middle]); continue; }

            const joinsLeft = i > 0 && value(i - 1) === current, joinsRight = next < columnCount && value(next) === current;
            const notch = Math.min(4, 0.2 * (right - left));
            for (const edge of [middle - half, middle + half]) {
                line([left, joinsLeft ? edge : middle], [left + notch, edge], [right - notch, edge], [right, joinsRight ? edge : middle]);
            }
            const symbol = row === 0 && diagram.showsSymbols && phaseOf(diagram, i)?.symbol;
            write(symbol || format(current, bits), left, middle, right - left);
        }
    }
    p.restore();
}
