// The number formats of the inspectors. Their order matches DasmNumbers.

import { preferences } from '../../preferences.svelte';

export const numberFormats = [
    { text: 'Hexadecimal', value: 'hex' },
    { text: 'Hexadecimal (Padded)', value: 'hex0' },
    { text: 'Decimal', value: 'dec' },
    { text: 'Decimal (Padded)', value: 'dec0' }
] as const;

const format = () => preferences.inspector.format;
const base = () => format().startsWith('hex') ? 16 : 10;

// The number of the format inside the core
export const coreFormat = () => numberFormats.findIndex(({ value }) => value === format());

// The number of digits of bytes, words, addresses, and long words in the decimal format
const decimalDigits: Record<number, number> = { 2: 3, 4: 5, 6: 8, 8: 10 };
export const digitCount = (digits: number) => base() === 10 ? decimalDigits[digits] ?? digits : digits;

// Padded numbers have the given number of digits, or more in the decimal format
export function formatNumber(value: number, digits: number) {
    return value.toString(base()).toUpperCase().padStart(format().endsWith('0') ? digitCount(digits) : 0, '0');
}

// Returns undefined if the text is no number. A prefix selects the hexadecimal format.
export function parseNumber(text: string, max: number) {
    const [, prefix, digits] = text.trim().match(/^(0x|\$)?([0-9a-f]+)$/i) ?? [];
    const radix = prefix ? 16 : base();
    if (!digits || radix === 10 && /\D/.test(digits)) return undefined;
    const value = parseInt(digits, radix);
    return value <= max ? value : undefined;
}
