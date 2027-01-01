<!-- An area next to the screen of the emulator, which shows one of the panels. The size is changed by dragging the edge. -->
<script lang="ts">
    import { preferences } from '../../preferences.svelte';
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import SuSymbol from '../../sulfur/SuSymbol.svelte';
    import { choosePanel, toggleArea, type InspectorProps, type Place } from './panels';
    import { takeFocus } from './focus';

    let { place, space = 0, emulator, panels, panel, onclose }: InspectorProps & {
        place: Place,
        space?: number                                          // The width if the user hasn't chosen one
    } = $props();

    const isRight = $derived(place === 'beside');
    const dimension = $derived(isRight ? 'sideWidth' : 'height');
    const current = $derived(preferences.inspector[place]);

    let root: HTMLElement;
    let dragged = $state<number>();                             // The size while the edge is being dragged
    const size = $derived(dragged ?? (preferences.inspector[dimension] || space));

    const measure = () => isRight ? root.offsetWidth : root.offsetHeight;
    const save = (value: number) => preferences.set('inspector', { [dimension]: Math.round(value) });

    function onpointerdown(e: PointerEvent & { currentTarget: HTMLElement }) {
        if (e.button !== 0) return;
        const edge = e.currentTarget, first = isRight ? e.clientX : e.clientY, before = measure();
        edge.setPointerCapture(e.pointerId);
        edge.onpointermove = (e) => dragged = before + first - (isRight ? e.clientX : e.clientY);
        edge.onlostpointercapture = () => {
            edge.onpointermove = edge.onlostpointercapture = null;
            if (dragged !== undefined) save(measure());          // The style sheet limits the size
            dragged = undefined;
        };
        e.preventDefault();
    }

    function onkeydown(e: KeyboardEvent) {
        const direction = { [isRight ? 'ArrowLeft' : 'ArrowUp']: 1, [isRight ? 'ArrowRight' : 'ArrowDown']: -1 }[e.key];
        if (!direction) return;
        save(measure() + 16 * direction);
        e.preventDefault();
    }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_no_noninteractive_tabindex -->
<section bind:this={root} data-inspector aria-label={panels.find(({ value }) => value === current)?.text} tabindex="-1" onmousedown={takeFocus} onfocusin={() => emulator.releaseKeys()}
         class="bg-background text-primary relative z-10 flex shrink-0 flex-col outline-none
                {isRight ? 'max-w-[calc(100%-200px)] min-w-80 border-l' : 'max-h-[calc(100%-120px)] min-h-40 border-t'} border-toolbar-border"
         style="{isRight ? 'width' : 'height'}: {size}px">
    <div role="separator" aria-label="Resize" aria-orientation={isRight ? 'vertical' : 'horizontal'} aria-valuenow={size} tabindex="0" {onpointerdown} {onkeydown}
         ondblclick={() => preferences.reset('inspector', [dimension])}
         class="focus-visible:bg-accent hover:bg-accent/60 absolute z-10 touch-none transition-colors
                {isRight ? 'inset-y-0 -left-1 w-1.5 cursor-ew-resize' : 'inset-x-0 -top-1 h-1.5 cursor-ns-resize'}"></div>
    <div class="flex shrink-0 items-center justify-between px-2 pt-1.5">
        <SuComboBox name="Panel" class="w-40 font-bold" items={panels} value={current} onselect={(name) => choosePanel(place, name)} />
        <button aria-label="Close Panel" title="Close Panel" class="text-tertiary hover:text-primary flex" onclick={() => toggleArea(place, onclose)}><SuSymbol symbol="x-circle" size={18} /></button>
    </div>
    <div class="@container min-h-0 flex-1 overflow-auto p-2">{@render panel(current)}</div>
</section>
