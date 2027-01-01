<!-- A waveform that is drawn by the core -->
<script lang="ts">
    import { onMount } from 'svelte';

    let { draw }: { draw: (width: number, height: number) => ImageData | undefined } = $props();

    let canvas: HTMLCanvasElement;
    let width = $state(0);
    let height = $state(0);

    onMount(() => {
        const context = canvas.getContext('2d')!;
        let request = requestAnimationFrame(function update() {
            request = requestAnimationFrame(update);
            const size = [Math.round(width * devicePixelRatio), Math.round(height * devicePixelRatio)] as const;
            const image = draw(...size);
            if (!image) return;
            if (canvas.width !== image.width || canvas.height !== image.height) [canvas.width, canvas.height] = size;
            context.putImageData(image, 0, 0);
        });
        return () => cancelAnimationFrame(request);
    });
</script>

<div bind:clientWidth={width} bind:clientHeight={height} class="bg-inset border-inset-border relative min-h-12 flex-1 overflow-hidden rounded-su border">
    <canvas bind:this={canvas} class="absolute inset-0 size-full"></canvas>
</div>
