<!-- See SiC64EventsPanel.qml -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SiEventList from '../../emulator/inspector/SiEventList.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import { useC64 } from '../context';

    const { inspector } = useC64().c64;
    const { clocks, slots } = $derived(inspector.events);
    onMount(() => inspector.watch('events'));

    const names = ['CPU Cycles', 'VICII Frames', 'CIA 1 Cycles', 'CIA 2 Cycles'];
</script>

<SiPanel name="events">
    <div class="flex h-full min-h-40 min-w-95 flex-col gap-1.5">
        <div class="grid grid-cols-2 gap-x-4 gap-y-0.5">
            {#each names as name, i}
                <span class="flex justify-between">{name}:<output aria-label={name} class="font-mono text-[12px]">{clocks[i]}</output></span>
            {/each}
        </div>
        <SiEventList {slots} />
    </div>
</SiPanel>
