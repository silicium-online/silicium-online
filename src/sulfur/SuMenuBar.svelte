<script lang="ts">
    import SuMenu from './SuMenu.svelte';
    import type { MenuItem } from './menu';

    let { menus }: { menus: { title: string, items: MenuItem[] }[] } = $props();

    let open = $state(-1);
    let bar: HTMLElement;
</script>

<svelte:window onpointerdown={(e) => { if (!bar.contains(e.target as Node)) open = -1; }} />

<div role="menubar" class="flex flex-wrap" bind:this={bar}>
    {#each menus as menu, i}
        <div class="relative">
            <button role="menuitem" aria-haspopup="menu" aria-expanded={open === i}
                    class="hover:bg-accent hover:text-accent-text small:h-6 h-(--menu-height,--spacing(7)) rounded-su px-2 {open === i ? 'bg-accent text-accent-text' : ''}"
                    onclick={() => open = open === i ? -1 : i} onpointerenter={() => { if (open >= 0) open = i; }}>{menu.title}</button>
            {#if open === i}
                <SuMenu items={menu.items} onclose={() => open = -1} />
            {/if}
        </div>
    {/each}
</div>
