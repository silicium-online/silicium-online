<!-- A popup menu. The parent element has to be positioned. -->
<script lang="ts">
    import SuSymbol from './SuSymbol.svelte';
    import type { MenuItem } from './menu';

    let { items, onclose, right = false }: { items: MenuItem[], onclose: () => void, right?: boolean } = $props();

    // Only reserve space for the checkmarks if there is one
    const gutter = $derived(items.some((item) => item.checked));
    let current = $state(-1);

    // Moves the menu to the side if the window is too narrow
    function fit(menu: HTMLElement) {
        const { left, right } = menu.getBoundingClientRect();
        const shift = Math.max(Math.min(innerWidth - 4 - right, 0), 4 - left);
        if (shift) menu.style.translate = `${shift}px`;
    }

    const isEnabled = (item: MenuItem) => item.enabled !== false;

    function trigger(item: MenuItem) {
        onclose();
        item.action?.();
    }

    function onkeydown(e: KeyboardEvent) {

        const selectable = items.map((_, i) => i).filter((i) => items[i].text && isEnabled(items[i]));
        const pos = selectable.indexOf(current);

        switch (e.key) {

            case 'Escape':      onclose(); break;
            case 'ArrowDown':   current = selectable[(pos + 1) % selectable.length]; break;
            case 'ArrowUp':     current = selectable.at(pos < 0 ? -1 : pos - 1)!; break;
            case 'Enter':
            case ' ':           if (current >= 0) trigger(items[current]); break;
            default:            return;
        }
        e.preventDefault();
        e.stopImmediatePropagation();
    }
</script>

<svelte:window onkeydowncapture={onkeydown} onblur={onclose} />

<div role="menu" {@attach fit} class="bg-background/96 border-surface-border absolute top-full z-50 min-w-40 rounded-su border p-2 shadow-lg {right ? 'right-0' : 'left-0'}">
    {#each items as item, i}
        {#if item.text}
            <button role={item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'} aria-checked={item.checked} disabled={!isEnabled(item)}
                    class="relative flex h-6.5 w-full items-center gap-1.5 rounded-su pr-2 text-left whitespace-nowrap {gutter ? 'pl-6' : 'pl-2'}
                           {!isEnabled(item) ? 'text-tertiary' : current === i ? 'bg-accent text-accent-text' : ''}"
                    onpointerenter={() => current = isEnabled(item) ? i : -1} onpointerleave={() => current = -1} onclick={() => trigger(item)}>
                {#if item.checked}
                    <span class="absolute left-1"><SuSymbol symbol="check" size={16} /></span>
                {/if}
                {#if item.icon}
                    <SuSymbol symbol={item.icon} />
                {/if}
                {item.text}
            </button>
        {:else}
            <div role="separator" class="bg-tertiary mx-2 my-1 h-px opacity-25"></div>
        {/if}
    {/each}
</div>
