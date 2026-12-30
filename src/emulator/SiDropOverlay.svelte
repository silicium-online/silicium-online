<!-- Shows the drop zones while a file is dragged over the page (see DropOverlay.qml) -->
<script lang="ts">
    import { fly } from 'svelte/transition';
    import { actions as hub } from '../hub/HubActions.svelte';

    let { zones, enabled = true, ondropped }: {
        zones: { id: string, text: string, image: string }[],
        enabled?: boolean,
        ondropped: (files: File[], zone: string | undefined) => void       // No zone if the file has missed all of them
    } = $props();

    let active = $state(false);
    let zone = $state<string>();

    // The sidebar handles files itself
    const isOutside = (e: DragEvent) => !!(e.target as Element).closest?.('aside');

    function ondragover(e: DragEvent) {
        if (!e.dataTransfer?.types.includes('Files')) return;
        e.preventDefault();
        if (!enabled || hub.showSettings) return;
        active = !isOutside(e);
        zone = (e.target as Element).closest?.<HTMLElement>('[data-zone]')?.dataset.zone;
    }

    function ondragleave(e: DragEvent) {
        if (!e.relatedTarget) active = false;
    }

    function ondrop(e: DragEvent) {
        e.preventDefault();                     // Otherwise, the browser opens the file
        if (!active) return;
        active = false;
        ondropped([...e.dataTransfer?.files ?? []], zone);
    }
</script>

<svelte:window {ondragover} {ondragleave} {ondrop} />

{#if active}
    <div class="absolute inset-x-0 top-4 z-30 flex flex-wrap justify-center gap-2" transition:fly={{ y: -140, duration: 350 }}>
        {#each zones as { id, text, image } (id)}
            <div data-zone={id} class="bg-surface border-background text-primary flex size-32 flex-col items-center rounded-su border p-2 {zone === id ? '' : 'opacity-90'}">
                <img src={image} alt="" class="pointer-events-none min-h-0 flex-1 dark:invert {zone === id ? 'opacity-80' : 'opacity-60'}">
                <span class="pointer-events-none">{text}</span>
            </div>
        {/each}
    </div>
{/if}
