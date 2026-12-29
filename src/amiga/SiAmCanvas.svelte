<!-- The screen of the Amiga. It has a ratio of 4:3, unless it is stretched (see CanvasWrapper.qml). -->
<script lang="ts">
    import { onMount, untrack } from 'svelte';
    import type { Machine } from '../hub/library.svelte';
    import type { Snapshot } from '../hub/rvm';
    import { preferences } from '../preferences.svelte';
    import { amiga } from './amiga.svelte';

    let { machine, snapshot }: { machine?: Machine, snapshot?: Snapshot } = $props();

    let area: HTMLElement;
    let canvas: HTMLCanvasElement;
    let available = $state.raw([0, 0]);

    const [width, height] = $derived.by(() => {
        const [w, h] = available;
        if (preferences.appearance.resizing === 'stretch') return [w, h];
        const width = Math.floor((preferences.appearance.resizing === 'crop' ? Math.max : Math.min)(w, h * 4 / 3));
        return [width, Math.floor(width * 3 / 4)];
    });

    onMount(() => {

        amiga.open(canvas, machine, snapshot);

        const observer = new ResizeObserver(() => available = [area.clientWidth, area.clientHeight]);
        observer.observe(area);
        document.addEventListener('pointerlockchange', onpointerlockchange);

        return () => {
            amiga.close();
            observer.disconnect();
            document.removeEventListener('pointerlockchange', onpointerlockchange);
        };
    });

    // Comes after onMount, which hands the canvas over
    $effect(() => {
        const [w, h] = [Math.round(width * devicePixelRatio), Math.round(height * devicePixelRatio)];
        if (w > 0 && h > 0) untrack(() => amiga.resize(w, h));
    });

    function onpointerlockchange() {
        amiga.mouseCaptured = document.pointerLockElement === canvas;
        if (!amiga.mouseCaptured) for (const button of [0, 1, 2]) amiga.mouseButton(button, false);
    }

    function onmousedown(e: MouseEvent) {
        if (amiga.mouseCaptured) amiga.mouseButton(e.button, true);
        else amiga.captureMouse();
        e.preventDefault();
    }
</script>

<div class="absolute inset-0 flex items-center justify-center overflow-hidden bg-black" bind:this={area}>
    <canvas bind:this={canvas} class="shrink-0" style:width="{width}px" style:height="{height}px" {onmousedown}
            onmouseup={(e) => amiga.mouseButton(e.button, false)}
            onmousemove={(e) => amiga.moveMouse(e.movementX, e.movementY)}
            oncontextmenu={(e) => e.preventDefault()}></canvas>
</div>
