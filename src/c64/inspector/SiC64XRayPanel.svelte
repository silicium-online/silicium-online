<!-- See SiC64XRayPanel.qml. If there is more space, the preview becomes larger. -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SuCheckBox from '../../sulfur/SuCheckBox.svelte';
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import SuSlider from '../../sulfur/SuSlider.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import { useC64 } from '../context';

    const { inspector } = useC64().c64;
    const { xray } = $derived(inspector);

    // Ordered as in XRayMode and DmaDisplayMode
    const modes = ['Off', 'DMA Scan', 'Layer Scan', 'Spectrum', 'Crosshairs'].map((text, value) => ({ text, value }));
    const styles = ['Foreground', 'Background', 'Mixed Layers'].map((text, value) => ({ text, value }));
    const hints: Record<number, string> = {
        0: 'The XRay view shows what happens behind the scenes. Choose what you want to see.',
        3: 'Each bar shows the accesses to one KB of memory. Reads grow upwards, writes grow downwards.',
        4: 'The cross shows the position of the beam when the machine is paused.'
    };

    // The colors of both modes are shared. The layers also have a bit.
    const channels = ['Refresh', 'Idle Reads', 'Characters', 'Graphics', 'Sprite Pointers', 'Sprite Data'].map((name, color) => ({ name, color }));
    const layers = [
        ...Array.from({ length: 8 }, (_, nr) => ({ name: `Sprite ${nr}`, color: nr, bit: 1 << nr })),
        { name: 'Border', color: 8, bit: 0x800 }, { name: 'Foreground', color: 9, bit: 0x400 }, { name: 'Background', color: 10, bit: 0x200 }
    ];

    let canvas: HTMLCanvasElement;

    onMount(() => {
        const context = canvas.getContext('2d')!;
        let request = requestAnimationFrame(function draw() {
            request = requestAnimationFrame(draw);
            const image = xray.mode ? inspector.xrayImage() : undefined;
            if (!image) { if (canvas.width) canvas.width = 0; return; }
            if (canvas.width !== image.width) [canvas.width, canvas.height] = [image.width, image.height];
            context.putImageData(image, 0, 0);
        });
        return () => cancelAnimationFrame(request);
    });
</script>

{#snippet row(name: string, color: number, checked: boolean, onselect: (checked: boolean) => void)}
    <div class="flex items-center justify-between gap-1">
        <SuCheckBox text={name} {checked} {onselect} />
        <input type="color" aria-label="Color of {name}" title="Color of {name}" value={xray.colors[color]} oninput={(e) => inspector.setXrayColor(color, e.currentTarget.value)}
               class="border-inset-border focus-visible:outline-accent h-4 w-7 shrink-0 appearance-none overflow-hidden rounded-[3px] border focus-visible:outline-2
                      [&::-moz-color-swatch]:border-0 [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0">
    </div>
{/snippet}

<SiPanel name="xray">
    {#snippet controls()}<SuComboBox name="Mode" class="max-w-44 flex-1" items={modes} value={xray.mode} onselect={(mode) => inspector.setXray({ mode })} />{/snippet}
    <div class="flex h-full min-h-60 min-w-90 gap-3">
        <div class="flex w-38 shrink-0 flex-col gap-1">
            {#if xray.mode === 1}
                {#each channels as { name, color }}{@render row(name, color, xray.channels[color], (checked) => inspector.setXrayChannel(color, checked))}{/each}
            {:else if xray.mode === 2}
                {#each layers as { name, color, bit }}{@render row(name, color, !!(xray.layers & bit), () => inspector.setXray({ layers: xray.layers ^ bit }))}{/each}
            {:else}
                <p class="text-secondary">{hints[xray.mode]}</p>
            {/if}
        </div>
        <div class="flex min-w-0 flex-1 flex-col gap-1.5">
            <div role="img" aria-label="Preview" class="border-inset-border relative min-h-0 flex-1 overflow-hidden rounded-su border bg-black">
                <canvas bind:this={canvas} width="0" height="0" class="absolute inset-0 size-full object-contain"></canvas>
            </div>
            <div class="flex justify-between gap-2">
                <SuCheckBox text="Show on Screen" checked={xray.overlay} enabled={!!xray.mode} onselect={(overlay) => inspector.setXray({ overlay })} />
                <SuCheckBox text="Zoom Out" checked={inspector.zoomedOut} onselect={(zoomedOut) => inspector.zoomedOut = zoomedOut} />
            </div>
            <div class="flex gap-2">
                <SuComboBox name="Overlay Style" class="w-32 shrink-0" items={styles} value={xray.style} enabled={!!xray.mode && xray.overlay} onselect={(style) => inspector.setXray({ style })} />
                <SuSlider name="Opacity" class="flex-1" max={255} value={xray.opacity} enabled={!!xray.mode && xray.overlay} onmoved={(opacity) => inspector.setXray({ opacity })} />
            </div>
        </div>
    </div>
</SiPanel>
