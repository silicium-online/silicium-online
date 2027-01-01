<!-- See SiAmEventsPanel.qml -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SiEventList from '../../emulator/inspector/SiEventList.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import { useAmiga } from '../context';

    const { inspector } = useAmiga().amiga;
    const { clocks, slots } = $derived(inspector.events);
    onMount(() => inspector.watch('events'));

    // Each clock is given in master cycles and in cycles of its own
    const names = ['CPU', 'Agnus', 'CIA A', 'CIA B'];
    const units = ['Master Cycles', 'Own Cycles'];
</script>

<SiPanel name="events">
    <div class="flex h-full min-h-40 min-w-95 flex-col gap-1.5">
        <div class="grid grid-cols-[auto_1fr_1fr_1fr_1fr] gap-x-2 gap-y-0.5 text-right">
            <span></span>
            {#each names as name}<span>{name}</span>{/each}
            {#each units as unit, i}
                <span class="text-left">{unit}:</span>
                {#each names as name, nr}<output aria-label="{name} {unit}" class="truncate font-mono text-[11px]">{clocks[2 * nr + i]}</output>{/each}
            {/each}
        </div>
        <SiEventList {slots} />
    </div>
</SiPanel>
