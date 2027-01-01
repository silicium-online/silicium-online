<!-- Arranges the screen of the emulator and the panels of the inspector. Without an inspector, there is only the screen. -->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import { preferences } from '../../preferences.svelte';
    import SiPanel from './SiPanel.svelte';
    import SiPanelHeader from './SiPanelHeader.svelte';
    import { openPanels, provideInspector, type InspectorProps } from './panels';

    let { inspector, children }: { inspector?: InspectorProps, children: Snippet } = $props();
    provideInspector(() => inspector!);

    // The second row and the second column contain the dividers
    const places = {
        grid: ['1 / 1', '1 / 3', '3 / 1', '3 / 3'],
        splitLeft: ['1 / 1', '3 / 1', '1 / 3 / -1 / 4'],
        splitRight: ['1 / 1 / -1 / 2', '1 / 3', '3 / 3'],
        columns: ['1 / 1', '1 / 3'],
        rows: ['1 / 1', '3 / 1']
    };
    const { layout, splitX, splitY } = $derived(preferences.inspector);
    const hasColumns = $derived(!!inspector && layout !== 'rows');
    const hasRows = $derived(!!inspector && layout !== 'columns');
    const place = (cell: number) => inspector ? places[layout][cell] : '1 / 1';

    // The emulator needs the screen, even if it isn't shown
    const open = $derived(inspector ? openPanels(inspector) : []);
    const hidesScreen = $derived(!!inspector && !open.includes('screen'));

    let grid: HTMLElement;
    let dragged = $state.raw<{ splitX?: number, splitY?: number }>({});     // While a divider is being moved

    const minWidth = 200, minHeight = 120;
    const tracks = (isDivided: boolean, min: number, split: number) => isDivided ? `minmax(${min}px, ${split}fr) 1px minmax(${min}px, ${1000 - split}fr)` : 'minmax(0, 1fr)';

    type Split = 'splitX' | 'splitY';

    function move(split: Split, pixels: number, first = 0) {
        const [size, min] = split === 'splitX' ? [grid.clientWidth, minWidth] : [grid.clientHeight, minHeight];
        return { [split]: Math.round(Math.max(min, Math.min(size - min, pixels - first)) / size * 1000) };
    }

    function onpointerdown(e: PointerEvent & { currentTarget: HTMLElement }, split: Split) {
        if (e.button !== 0) return;
        const divider = e.currentTarget, { left, top } = grid.getBoundingClientRect();
        divider.setPointerCapture(e.pointerId);
        divider.onpointermove = (e) => dragged = split === 'splitX' ? move(split, e.clientX, left) : move(split, e.clientY, top);
        divider.onlostpointercapture = () => {
            divider.onpointermove = divider.onlostpointercapture = null;
            preferences.set('inspector', dragged);
            dragged = {};
        };
        e.preventDefault();
    }

    function onkeydown(e: KeyboardEvent, split: Split) {
        const keys = split === 'splitX' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
        if (!keys.includes(e.key)) return;
        const size = split === 'splitX' ? grid.clientWidth : grid.clientHeight;
        preferences.set('inspector', move(split, preferences.inspector[split] * size / 1000 + (e.key === keys[0] ? -16 : 16)));
        e.preventDefault();
    }
</script>

{#snippet divider(split: Split, area: string)}
    {const isVertical = $derived(split === 'splitX')}
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_no_noninteractive_tabindex -->
    <div role="separator" data-inspector aria-label={isVertical ? 'Column Divider' : 'Row Divider'} aria-orientation={isVertical ? 'vertical' : 'horizontal'} aria-valuenow={preferences.inspector[split] / 10}
         tabindex="0" onpointerdown={(e) => onpointerdown(e, split)} onkeydown={(e) => onkeydown(e, split)} ondblclick={() => preferences.reset('inspector', [split])}
         style:grid-area={area} class="bg-toolbar-border group relative z-10 touch-none outline-none {isVertical ? 'cursor-ew-resize' : 'cursor-ns-resize'}">
        <div class="group-hover:bg-accent/60 group-focus-visible:bg-accent absolute transition-colors {isVertical ? '-inset-x-0.75 inset-y-0' : '-inset-y-0.75 inset-x-0'}"></div>
    </div>
{/snippet}

<!-- The panels are always created in the same order, so they keep their state if they change places -->
<div bind:this={grid} class="grid min-h-0 flex-1" style:grid-template-columns={tracks(hasColumns, minWidth, dragged.splitX ?? splitX)} style:grid-template-rows={tracks(hasRows, minHeight, dragged.splitY ?? splitY)}>
    <div class="min-h-0 min-w-0 flex-col {hidesScreen ? 'hidden' : 'flex'}" style:grid-area={place(open.indexOf('screen'))}>
        {#if inspector}<div data-inspector class="bg-background text-primary"><SiPanelHeader name="screen" /></div>{/if}
        {@render children()}
    </div>
    {#if inspector}
        {#each inspector.panels.filter(({ value }) => open.includes(value)) as { value } (value)}
            <div class="min-h-0 min-w-0" style:grid-area={place(open.indexOf(value))}>{@render inspector.panel(value)}</div>
        {/each}
        {#each open as name, cell}
            {#if name === 'none'}<div class="min-h-0 min-w-0" style:grid-area={place(cell)}><SiPanel {name} {cell} /></div>{/if}
        {/each}
        {#if hasColumns}{@render divider('splitX', '1 / 2 / -1 / 3')}{/if}
        {#if hasRows}{@render divider('splitY', layout === 'splitLeft' ? '2 / 1 / 3 / 2' : layout === 'splitRight' ? '2 / 3 / 3 / 4' : '2 / 1 / 3 / -1')}{/if}
    {/if}
</div>
