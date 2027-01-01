<!-- A number with its name in front of it. It has the format of the inspectors, unless it is shown in binary. -->
<script lang="ts">
    import { formatNumber } from './numbers';

    let { name, value, digits = 2, binary = false, hidesName = false, small = false, enabled = true }: {
        name: string, value: number, digits?: 1 | 2 | 3 | 4 | 6 | 8, binary?: boolean, hidesName?: boolean, small?: boolean, enabled?: boolean } = $props();
    const width = $derived(binary ? digits === 4 ? 'w-30' : 'w-17' : small ? { 1: 'w-4.5', 2: 'w-6', 3: 'w-6', 4: 'w-9.5', 6: 'w-14', 8: 'w-17.5' }[digits] : { 1: 'w-7', 2: 'w-9', 3: 'w-11', 4: 'w-13', 6: 'w-16', 8: 'w-19' }[digits]);
</script>

<span class="flex items-center justify-between gap-1 whitespace-nowrap {small ? 'text-small' : ''} {enabled ? '' : 'text-disabled'}">
    {#if !hidesName}{name}:{/if}
    <output aria-label={name} class="bg-inset border-inset-border shrink-0 rounded-su border text-center font-mono {small ? 'h-4.25 text-[11px] leading-3.75' : 'h-4.75 text-[12px] leading-4.25'} {width}"
        >{binary ? value.toString(2).padStart(4 * digits, '0') : formatNumber(value, digits)}</output>
</span>
