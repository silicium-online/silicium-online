// The timing diagram of the logic analyzers (see SiC64LogicView.cpp and SiAmLogicView.cpp). The newest sample is located at
// the right end. Each cycle consists of one or more clock phases, which are drawn as a column each.

import { formatNumber } from './numbers';

// What has been recorded in a clock phase. Missing values are negative, for example because nobody uses the bus.
export type Phase = {
    cycle: number,                  // The position in the line
    position: string,               // The full position
    access?: string,                // Who uses the bus, as a short name ... (missing if the access has started in the previous phase)
    accessText: string,             // ... and as a long one
    color?: string,                 // Marks the access
    values: number[],               // The address bus, the data bus, and the channels
    symbol?: string                 // The name of the address
};

export type Diagram = {
    phases: (Phase | undefined)[],
    phasesPerCycle: number,
    bits: number[],                 // The size of the values. Unused channels have none.
    columnWidth: number, height: number, showsSymbols: boolean
};

// The heights of the cycles and of both buses. The channels share the rest.
const headerHeight = 32, busHeight = 30;
export const topHeight = headerHeight + 2 * busHeight;

function rowsOf({ bits, height }: Diagram) {
    const size = (height - topHeight) / (bits.length - 2);
    return bits.map((bits, i) => i < 2 ? { bits, top: headerHeight + i * busHeight, size: busHeight } : { bits, top: topHeight + (i - 2) * size, size });
}

const format = (value: number, bits: number) => formatNumber(value, bits > 16 ? 6 : bits > 8 ? 4 : bits > 4 ? 2 : 1);

// Describes the sample at a position of the diagram
export function describe(diagram: Diagram, x: number, y: number) {
    const phase = diagram.phases[Math.floor(x / diagram.columnWidth)];
    if (!phase) return '';
    const row = rowsOf(diagram).findIndex(({ top, size }) => y >= top && y < top + size);
    const value = row < 0 ? -1 : phase.values[row];
    return [phase.position, phase.accessText, value < 0 ? '' : `Value: ${format(value, diagram.bits[row])}`].filter(Boolean).join('  ');
}

// Draws the part of the diagram that starts at an offset
export function drawLogic(p: CanvasRenderingContext2D, diagram: Diagram, offset: number, width: number, colors: { text: string, line: string }) {

    const { columnWidth: dx, height, phases, phasesPerCycle } = diagram;
    const columnCount = phases.length;
    p.clearRect(0, 0, width, height);
    p.save();
    p.translate(-offset, 0);
    p.font = '10px ui-monospace, Menlo, monospace';
    p.textAlign = 'center';
    p.textBaseline = 'middle';

    // Don't start inside of a cycle
    const cycleOf = (column: number) => Math.floor(column / phasesPerCycle);
    const isFirst = (column: number) => column % phasesPerCycle === 0;
    const first = cycleOf(Math.max(0, Math.floor(offset / dx))) * phasesPerCycle;
    const last = Math.min(columnCount - 1, Math.floor((offset + width) / dx));
    const endOf = (column: number, belongs: (column: number) => boolean) => {
        let end = column + 1;
        while (end < columnCount && belongs(end)) end++;
        return end;
    };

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

    // The grid. The lines are only drawn if there is enough space.
    p.strokeStyle = colors.line;
    p.lineWidth = 0.5;
    for (let i = Math.max(first, 1); i <= last; i++) {
        if (isFirst(i) ? phasesPerCycle * dx < 4 : dx < 8) continue;
        p.setLineDash(isFirst(i) ? [] : [1, 2]);
        line([i * dx, 0], [i * dx, height]);
    }
    p.setLineDash([]);

    // The cycles, and who accesses the bus
    for (let i = first; i <= last; i++) {
        const phase = phases[i];
        if (!phase) continue;
        p.fillStyle = colors.text;
        if (isFirst(i)) write(formatNumber(phase.cycle, 2), i * dx, 8, phasesPerCycle * dx);
        if (phase.access !== undefined) {
            const next = endOf(i, (column) => cycleOf(i) === cycleOf(column) && !!phases[column] && phases[column].access === undefined);
            write(phase.access, i * dx, headerHeight - 7, (next - i) * dx);
        }
        if (phase.color) {
            p.fillStyle = phase.color;
            p.fillRect(i * dx, headerHeight / 2 - 2, dx, 4);
        }
    }

    p.fillStyle = p.strokeStyle = colors.text;
    p.lineWidth = 1.25;
    for (const [row, { bits, top, size }] of rowsOf(diagram).entries()) {

        const value = (column: number) => phases[column]?.values[row] ?? -1;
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

            // Equal values appear once per cycle. Their cells are joined.
            const current = value(i);
            next = endOf(i, (column) => cycleOf(i) === cycleOf(column) && value(column) === current);
            const left = i * dx, right = next * dx;
            if (current < 0) { line([left, middle], [right, middle]); continue; }

            const joinsLeft = i > 0 && value(i - 1) === current, joinsRight = next < columnCount && value(next) === current;
            const notch = Math.min(4, 0.2 * (right - left));
            for (const edge of [middle - half, middle + half]) {
                line([left, joinsLeft ? edge : middle], [left + notch, edge], [right - notch, edge], [right, joinsRight ? edge : middle]);
            }
            const symbol = row === 0 && diagram.showsSymbols && phases[i]?.symbol;
            write(symbol || format(current, bits), left, middle, right - left);
        }
    }
    p.restore();
}
