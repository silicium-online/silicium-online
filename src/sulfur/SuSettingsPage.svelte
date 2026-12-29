<!-- A page of a settings window: a bar with a menu and a heading above the contents (SettingsPage) -->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import SuMenu from './SuMenu.svelte';
    import SuSymbol from './SuSymbol.svelte';
    import type { MenuItem } from './menu';

    let { heading, items = [], accessory, children }: {
        heading: string, items?: MenuItem[], accessory?: Snippet, children: Snippet } = $props();

    let open = $state(false);
    let root = $state<HTMLElement>();
</script>

<svelte:window onpointerdown={(e) => { if (!root?.contains(e.target as Node)) open = false; }} />

<div class="flex h-full flex-col gap-2 p-2">
    <div class="bg-surface-elevated flex min-h-9.5 shrink-0 items-center gap-2 rounded-su px-2 py-1">
        {#if items.length > 0}
            <div class="relative flex" bind:this={root}>
                <button aria-label="Menu" aria-haspopup="menu" aria-expanded={open} class="text-accent flex" onclick={() => open = !open}><SuSymbol symbol="list" size={26} /></button>
                {#if open}<SuMenu {items} onclose={() => open = false} />{/if}
            </div>
        {/if}
        <h2 class="font-bold">{heading}</h2>
        <div class="ml-auto">{@render accessory?.()}</div>
    </div>
    <div class="min-h-0 flex-1 overflow-y-auto">{@render children()}</div>
</div>
