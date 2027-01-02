<!-- A popup menu. The parent element has to be positioned. Submenus open next to their item. -->
<script lang="ts">
    import { untrack } from 'svelte';
    import SuMenu from './SuMenu.svelte';
    import SuSymbol from './SuSymbol.svelte';
    import type { MenuItem } from './menu';

    let { items, onclose, right = false, above = false, top, selectsFirst = false, onenter }: {
        items: MenuItem[], onclose: () => void, right?: boolean, above?: boolean,
        // Only used by submenus. The first one is the position in the parent menu.
        top?: number, selectsFirst?: boolean, onenter?: () => void
    } = $props();

    // Only reserve space for the checkmarks if there is one
    const gutter = $derived(items.some((item) => item.checked));
    let current = $state(-1);

    // The submenu. It stays open for a moment, as the mouse may cross other items on its way to it.
    let submenu = $state.raw<{ index: number, top: number, byKey: boolean } | null>(null);
    let list: HTMLElement;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function openSubmenu(index: number, byKey = false) {
        clearTimeout(timer);
        const button = list.querySelector<HTMLElement>(`:scope > [data-index="${index}"]`);
        submenu = items[index].items && button ? { index, top: button.offsetTop - 9, byKey } : null;
    }

    function enter(index: number) {
        current = isEnabled(items[index]) ? index : -1;
        clearTimeout(timer);
        if (submenu?.index === index) return;
        if (submenu) timer = setTimeout(() => openSubmenu(index), 200);
        else openSubmenu(index);
    }

    $effect(() => {
        if (selectsFirst) untrack(() => current = items.findIndex((item) => item.text && isEnabled(item)));
        return () => clearTimeout(timer);
    });

    // Moves the menu if the window is too small. A submenu changes to the other side if there is more space.
    function fit(menu: HTMLElement) {
        if (top !== undefined) {
            const parent = menu.parentElement!.getBoundingClientRect();
            const { width, bottom } = menu.getBoundingClientRect();
            if (parent.right + width > innerWidth - 4 && parent.left > innerWidth - parent.right) {
                menu.style.left = 'auto';
                menu.style.right = 'calc(100% - 4px)';
            }
            menu.style.top = `${top + Math.min(innerHeight - 4 - bottom, 0)}px`;
        }
        const { left, right } = menu.getBoundingClientRect();
        const shift = Math.max(Math.min(innerWidth - 4 - right, 0), 4 - left);
        if (shift) menu.style.translate = `${shift}px`;
    }

    const isEnabled = (item: MenuItem) => item.enabled !== false;

    function trigger(item: MenuItem) {
        if (item.items) return openSubmenu(items.indexOf(item));
        onclose();
        item.action?.();
    }

    function onkeydown(e: KeyboardEvent) {

        // The keys belong to the submenu
        if (submenu) {
            if (e.key !== 'ArrowLeft') return;
            current = submenu.index;
            submenu = null;
            e.preventDefault();
            e.stopImmediatePropagation();
            return;
        }

        const selectable = items.map((_, i) => i).filter((i) => items[i].text && isEnabled(items[i]));
        const pos = selectable.indexOf(current);

        switch (e.key) {

            case 'Escape':      onclose(); break;
            case 'ArrowDown':   current = selectable[(pos + 1) % selectable.length]; break;
            case 'ArrowUp':     current = selectable.at(pos < 0 ? -1 : pos - 1)!; break;
            case 'Enter':
            case ' ':           if (items[current]?.items) openSubmenu(current, true); else if (current >= 0) trigger(items[current]); break;
            case 'ArrowRight':  if (!items[current]?.items) return; openSubmenu(current, true); break;
            default:            return;
        }
        e.preventDefault();
        e.stopImmediatePropagation();
    }
</script>

<svelte:window onkeydowncapture={onkeydown} onblur={onclose} />

<div role="menu" tabindex="-1" bind:this={list} {@attach fit} onpointerenter={() => onenter?.()}
     class="bg-background/96 border-surface-border absolute z-50 min-w-40 rounded-su border p-2 shadow-lg outline-none
            {top !== undefined ? 'left-[calc(100%-4px)]' : `${above ? 'bottom-full' : 'top-full'} ${right ? 'right-0' : 'left-0'}`}">
    {#each items as item, i}
        {#if item.text}
            <button role={item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'} aria-checked={item.checked} data-index={i}
                    aria-haspopup={item.items ? 'menu' : undefined} aria-expanded={item.items ? submenu?.index === i : undefined} disabled={!isEnabled(item)}
                    class="relative flex h-6.5 w-full items-center gap-1.5 rounded-su pr-2 text-left whitespace-nowrap {gutter ? 'pl-6' : 'pl-2'}
                           {!isEnabled(item) ? 'text-tertiary' : current === i || submenu?.index === i ? 'bg-accent text-accent-text' : ''}"
                    onpointerenter={() => enter(i)} onpointerleave={() => current = -1} onclick={() => trigger(item)}>
                {#if item.checked}
                    <span class="absolute left-1"><SuSymbol symbol="check" size={16} /></span>
                {/if}
                {#if item.icon}
                    <SuSymbol symbol={item.icon} />
                {/if}
                {item.text}
                {#if item.items}
                    <span class="-mr-1 ml-auto pl-3"><SuSymbol symbol="caret-right" size={14} /></span>
                {/if}
            </button>
            {#if item.items && submenu?.index === i}
                <SuMenu items={item.items} top={submenu.top} selectsFirst={submenu.byKey} {onclose} onenter={() => { clearTimeout(timer); current = -1; }} />
            {/if}
        {:else}
            <div role="separator" class="bg-tertiary mx-2 my-1 h-px opacity-25"></div>
        {/if}
    {/each}
</div>
