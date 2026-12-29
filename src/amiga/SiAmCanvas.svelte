<!-- The screen of the Amiga, always with a ratio of 4:3 -->
<script lang="ts">
    import { onMount } from 'svelte';
    import { library, type Machine } from '../hub/library.svelte';
    import { amiga } from './amiga.svelte';

    let { machine }: { machine?: Machine } = $props();

    let area: HTMLElement;
    let canvas: HTMLCanvasElement;
    let width = $state(0);
    let height = $state(0);

    onMount(() => {

        amiga.open(canvas, machine?.manifest.name, machine && library.read(machine));

        const observer = new ResizeObserver(() => {
            width = Math.floor(Math.min(area.clientWidth, area.clientHeight * 4 / 3));
            height = Math.floor(width * 3 / 4);
            amiga.resize(Math.round(width * devicePixelRatio), Math.round(height * devicePixelRatio));
        });
        observer.observe(area);
        document.addEventListener('pointerlockchange', onpointerlockchange);

        return () => {
            amiga.close();
            observer.disconnect();
            document.removeEventListener('pointerlockchange', onpointerlockchange);
        };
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

<div class="absolute inset-0 flex items-center justify-center bg-black" bind:this={area}>
    <canvas bind:this={canvas} style:width="{width}px" style:height="{height}px" {onmousedown}
            onmouseup={(e) => amiga.mouseButton(e.button, false)}
            onmousemove={(e) => amiga.moveMouse(e.movementX, e.movementY)}
            oncontextmenu={(e) => e.preventDefault()}></canvas>
</div>
