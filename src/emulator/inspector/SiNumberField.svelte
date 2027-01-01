<!-- A field for a number in the format of the inspectors. Invalid input is discarded. -->
<script lang="ts">
    import { formatNumber, parseNumber } from './numbers';

    let { name, value, digits = 4, max = 16 ** digits - 1, enabled = true, placeholder, class: extra = '', onselect }: {
        name: string,
        value?: number,                     // Without a value, the field is cleared after each input
        digits?: number, max?: number, enabled?: boolean, placeholder?: string, class?: string,
        onselect: (value: number) => void
    } = $props();

    const text = $derived(value === undefined ? '' : formatNumber(value, digits));

    // The owner changes the value. Until then, the field shows the old one.
    function commit(input: HTMLInputElement) {
        const number = input.value === text ? undefined : parseNumber(input.value, max);
        if (number !== undefined) onselect(number);
        input.value = text;
    }

    function onkeydown(e: KeyboardEvent & { currentTarget: HTMLInputElement }) {
        if (e.key === 'Enter') commit(e.currentTarget);
        else if (e.key === 'Escape') e.currentTarget.value = text;
        else return;
        if (value !== undefined) e.currentTarget.blur();
        e.preventDefault();
    }
</script>

<input type="text" aria-label={name} title={name} value={text} disabled={!enabled} {placeholder} spellcheck="false" autocomplete="off" {onkeydown}
       onfocus={(e) => e.currentTarget.select()} onblur={(e) => commit(e.currentTarget)}
       class="bg-inset border-inset-border focus-visible:outline-accent disabled:text-disabled placeholder:text-tertiary h-5.5 min-w-0 rounded-su border px-1 font-mono text-[12px]
              uppercase select-text placeholder:font-sans placeholder:normal-case focus-visible:outline-2 {extra}">
