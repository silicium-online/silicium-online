<!-- Shows a drop zone for each drive while a file is dragged over the page -->
<script lang="ts">
    import { fly } from 'svelte/transition';
    import { amiga } from './amiga.svelte';
    import { actions } from './SiAmActions.svelte';
    import drop35 from '../assets/drop-35.png';

    let active = $state(false);
    let zone = $state(-1);

    function ondragover(e: DragEvent) {
        if (!e.dataTransfer?.types.includes('Files')) return;
        e.preventDefault();
        if (actions.showSettings) return;       // Only accepts ROMs
        active = true;
        const target = (e.target as Element).closest?.<HTMLElement>('[data-drive]');
        zone = target ? Number(target.dataset.drive) : -1;
    }

    function ondragleave(e: DragEvent) {
        if (!e.relatedTarget) active = false;
    }

    // A file that misses the zones goes to the first drive
    function ondrop(e: DragEvent) {
        e.preventDefault();                     // Otherwise, the browser opens the file
        if (!active) return;
        active = false;
        actions.insertFiles(Math.max(zone, 0), [...e.dataTransfer?.files ?? []]);
    }
</script>

<svelte:window {ondragover} {ondragleave} {ondrop} />

{#if active}
    <div class="absolute inset-x-0 top-4 z-30 flex justify-center gap-2" transition:fly={{ y: -140, duration: 350 }}>
        {#each amiga.drives as drive, nr}
            {#if drive.connected}<div data-drive={nr} class="bg-surface border-background text-primary flex size-32 flex-col items-center rounded-su border p-2 {zone === nr ? '' : 'opacity-90'}">
                <img src={drop35} alt="" class="pointer-events-none min-h-0 flex-1 dark:invert {zone === nr ? 'opacity-80' : 'opacity-60'}">
                <span class="pointer-events-none">Df{nr}</span>
            </div>{/if}
        {/each}
    </div>
{/if}
