<!-- The screen of an emulator. It has a ratio of 4:3, unless it is stretched (see CanvasWrapper.qml). -->
<script lang="ts">
    import { onMount, untrack } from 'svelte';
    import { preferences } from '../preferences.svelte';

    let { mouseCaptured, onopen, onclose, onresize, oncapture, oncapturechange, onmousebutton, onmousemove }: {
        mouseCaptured: boolean,
        onopen: (canvas: HTMLCanvasElement) => void,
        onclose: () => void,
        onresize: (width: number, height: number) => void,
        oncapture: () => void,                              // The user has clicked the screen
        oncapturechange: (captured: boolean) => void,
        onmousebutton: (button: number, down: boolean) => void,
        onmousemove: (dx: number, dy: number) => void
    } = $props();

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

        onopen(canvas);

        const observer = new ResizeObserver(() => available = [area.clientWidth, area.clientHeight]);
        observer.observe(area);
        document.addEventListener('pointerlockchange', onpointerlockchange);

        return () => {
            onclose();
            observer.disconnect();
            document.removeEventListener('pointerlockchange', onpointerlockchange);
        };
    });

    // Comes after onMount, which hands the canvas over
    $effect(() => {
        const [w, h] = [Math.round(width * devicePixelRatio), Math.round(height * devicePixelRatio)];
        if (w > 0 && h > 0) untrack(() => onresize(w, h));
    });

    function onpointerlockchange() {
        const captured = document.pointerLockElement === canvas;
        if (!captured) for (const button of [0, 1, 2]) onmousebutton(button, false);
        oncapturechange(captured);
    }

    function onmousedown(e: MouseEvent) {
        if (mouseCaptured) onmousebutton(e.button, true); else oncapture();
        e.preventDefault();
    }
</script>

<div class="absolute inset-0 flex items-center justify-center overflow-hidden bg-black" bind:this={area}>
    <canvas bind:this={canvas} class="shrink-0" style:width="{width}px" style:height="{height}px" {onmousedown}
            onmouseup={(e) => onmousebutton(e.button, false)}
            onmousemove={(e) => onmousemove(e.movementX, e.movementY)}
            oncontextmenu={(e) => e.preventDefault()}></canvas>
</div>
