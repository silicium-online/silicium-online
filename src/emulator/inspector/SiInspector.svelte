<!-- An inspector. It is docked to the screen of the emulator, which shrinks. The size is changed by dragging the edge. -->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import { preferences } from '../../preferences.svelte';
    import SiInspectorToolbar from './SiInspectorToolbar.svelte';
    import type { Debugger } from './debugger';

    let { emulator, title, children, onclose, onfocus }: {
        emulator: Debugger, title: string, children: Snippet, onclose: () => void,
        onfocus: () => void                                     // From now on, the keys belong to the inspector
    } = $props();

    const isRight = $derived(preferences.inspector.side === 'right');
    const dimension = $derived(isRight ? 'width' : 'height');

    let root: HTMLElement;
    let dragged = $state<number>();                             // The size while the edge is being dragged
    const size = $derived(dragged ?? preferences.inspector[dimension]);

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

    // Buttons don't take the focus. Otherwise, Space and Return would press them again, and some browsers don't focus them anyway.
    function onmousedown(e: MouseEvent) {
        if ((e.target as Element).closest('input')) return;
        e.preventDefault();
        root.focus({ preventScroll: true });
    }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_no_noninteractive_tabindex -->
<section bind:this={root} data-inspector aria-label={title} tabindex="-1" {onmousedown} onfocusin={onfocus}
         class="bg-background text-primary relative z-10 flex shrink-0 flex-col outline-none
                {isRight ? 'max-w-[calc(100%-200px)] min-w-80 border-l' : 'max-h-[calc(100%-120px)] min-h-40 border-t'} border-toolbar-border"
         style="{dimension}: {size}px">
    <div role="separator" aria-label="Resize" aria-orientation={isRight ? 'vertical' : 'horizontal'} aria-valuenow={size} tabindex="0" {onpointerdown} {onkeydown}
         ondblclick={() => preferences.reset('inspector', [dimension])}
         class="focus-visible:bg-accent hover:bg-accent/60 absolute z-10 touch-none transition-colors
                {isRight ? 'inset-y-0 -left-1 w-1.5 cursor-ew-resize' : 'inset-x-0 -top-1 h-1.5 cursor-ns-resize'}"></div>
    <div class="relative z-20"><SiInspectorToolbar {emulator} {title} {onclose} /></div>
    <div class="@container min-h-0 flex-1 overflow-auto p-2">{@render children()}</div>
</section>
