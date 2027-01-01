<!-- The menus of an app. The bar always consists of a single row. Menus that don't fit are moved into a menu named 'More'. -->
<script lang="ts">
    import SuMenu from './SuMenu.svelte';
    import type { MenuItem } from './menu';

    let { menus }: { menus: { title: string, items: MenuItem[] }[] } = $props();

    let open = $state('');                          // The title of the open menu
    let bar: HTMLElement;

    const more = 'More';
    const padding = 16;                             // The left and right padding of a title
    let width = $state(0);
    let sizes = $state<Record<string, DOMRectReadOnly | undefined>>({});

    const widthOf = (titles: string[]) => titles.reduce((sum, title) => sum + (sizes[title]?.width ?? 0) + padding, 0);
    const visible = $derived.by(() => {
        const titles = menus.map(({ title }) => title);
        if (!sizes[more] || widthOf(titles) <= width) return menus;
        let count = titles.length - 1;
        while (count > 0 && widthOf([...titles.slice(0, count), more]) > width) count--;
        return [...menus.slice(0, count), { title: more, items: menus.slice(count).map(({ title, items }) => ({ text: title, items })) }];
    });
</script>

<svelte:window onpointerdown={(e) => { if (!bar.contains(e.target as Node)) open = ''; }} />

<div class="relative" bind:clientWidth={width}>
    <!-- Measures the titles, including those that are not shown -->
    <div class="invisible absolute flex h-0 w-0 overflow-hidden" aria-hidden="true">
        {#each [...menus.map(({ title }) => title), more] as title (title)}<span class="shrink-0 whitespace-nowrap" bind:contentRect={sizes[title]}>{title}</span>{/each}
    </div>
    <div role="menubar" class="flex" bind:this={bar}>
        {#each visible as menu (menu.title)}
            <div class="relative shrink-0">
                <button role="menuitem" aria-haspopup="menu" aria-expanded={open === menu.title}
                        class="hover:bg-accent hover:text-accent-text small:h-6 h-(--menu-height,--spacing(7)) rounded-su px-2 whitespace-nowrap {open === menu.title ? 'bg-accent text-accent-text' : ''}"
                        onclick={() => open = open === menu.title ? '' : menu.title} onpointerenter={() => { if (open) open = menu.title; }}>{menu.title}</button>
                {#if open === menu.title}
                    <SuMenu items={menu.items} onclose={() => open = ''} />
                {/if}
            </div>
        {/each}
    </div>
</div>
