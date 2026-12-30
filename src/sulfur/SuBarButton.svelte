<!-- A button in a bar. Has to be placed in a SuBarGroup. Opens a menu if items are given. -->
<script lang="ts">
    import SuSymbol from './SuSymbol.svelte';
    import SuMenu from './SuMenu.svelte';
    import type { Icon } from './icons';
    import type { MenuItem } from './menu';

    let { symbol, angle = 0, text, enabled = true, checked = false, items, right = false, tooltip = true, onclick }: {
        symbol: Icon, angle?: number, text: string, enabled?: boolean, checked?: boolean, items?: MenuItem[],
        right?: boolean, tooltip?: boolean, onclick?: () => void } = $props();

    let open = $state(false);
    let root: HTMLElement;
</script>

<svelte:window onpointerdown={(e) => { if (!root.contains(e.target as Node)) open = false; }} />

<div class="group relative" bind:this={root}>
    <button aria-label={text} aria-haspopup={items ? 'menu' : undefined} disabled={!enabled}
            class="active:su-fill-down small:bg-none small:enabled:hover:bg-accent small:enabled:hover:text-accent-text small:enabled:active:bg-accent
                   small:h-7 small:w-8 flex h-5.5 w-7.5 items-center justify-center rounded-[3px]
                   {!enabled ? 'text-disabled' : checked || open ? 'su-fill-accent text-accent-text small:bg-accent' : 'small:text-secondary'}"
            onclick={() => items ? open = !open : onclick?.()}>
        <SuSymbol {symbol} {angle} />
    </button>
    {#if open && items}
        <SuMenu {items} {right} onclose={() => open = false} />
    {:else if tooltip}
        <!-- The tooltip (SuToolTip) -->
        <div class="bg-background border-background-border text-small pointer-events-none absolute top-full z-40 mt-1 rounded-su border p-2
                    whitespace-nowrap opacity-0 shadow transition-opacity group-hover:opacity-100 group-hover:delay-500 {right ? 'right-0' : 'left-0'}">{text}</div>
    {/if}
</div>
