<!-- A number with its name in front of it. It has the format of the inspectors, unless it is shown as eight bits. -->
<script lang="ts">
    import { formatNumber } from './numbers';

    let { name, value, digits = 2, binary = false, hidesName = false }: { name: string, value: number, digits?: 1 | 2 | 3 | 4, binary?: boolean, hidesName?: boolean } = $props();
    const width = $derived(binary ? 'w-17' : { 1: 'w-7', 2: 'w-9', 3: 'w-11', 4: 'w-13' }[digits]);
</script>

<span class="flex items-center justify-between gap-1 whitespace-nowrap">
    {#if !hidesName}{name}:{/if}
    <output aria-label={name} class="bg-inset border-inset-border h-4.75 shrink-0 rounded-su border text-center font-mono text-[12px] leading-4.25 {width}"
        >{binary ? value.toString(2).padStart(8, '0') : formatNumber(value, digits)}</output>
</span>
