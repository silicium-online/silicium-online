<!-- The frame of the XRay views. The picture is as large as the one of the screen. The panel scrolls down to the controls. -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SuCheckBox from '../../sulfur/SuCheckBox.svelte';
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import SuSlider from '../../sulfur/SuSlider.svelte';
    import { screenSize } from '../screen-size';
    import SiPanel from './SiPanel.svelte';

    type Settings = { mode: number, overlay: boolean, style: number, opacity: number };

    let { settings, modes, hint, rows, zoomedOut, image, onchange, onselect, oncolor, onzoom }: {
        settings: Settings,
        modes: string[],
        hint?: string,                                                  // Shown if the mode has no rows
        rows: { name: string, color: string, checked: boolean }[],      // What the current mode can show
        zoomedOut: boolean,
        image: () => ImageData | undefined,
        onchange: (values: Partial<Settings>) => void,
        onselect: (row: number, checked: boolean) => void,
        oncolor: (row: number, color: string) => void,
        onzoom: (zoomedOut: boolean) => void
    } = $props();

    // Ordered as in DmaDisplayMode
    const styles = ['Foreground', 'Background', 'Mixed Layers'].map((text, value) => ({ text, value }));

    let canvas: HTMLCanvasElement;
    let areaWidth = $state(0);
    let areaHeight = $state(0);
    const [width, height] = $derived(screenSize(areaWidth, areaHeight));

    onMount(() => {
        const context = canvas.getContext('2d')!;
        let request = requestAnimationFrame(function draw() {
            request = requestAnimationFrame(draw);
            const picture = settings.mode ? image() : undefined;
            if (!picture) { if (canvas.width) canvas.width = 0; return; }
            if (canvas.width !== picture.width) [canvas.width, canvas.height] = [picture.width, picture.height];
            context.putImageData(picture, 0, 0);
        });
        return () => cancelAnimationFrame(request);
    });
</script>

<SiPanel name="xray">
    {#snippet controls()}<SuComboBox name="Mode" class="max-w-44 flex-1" items={modes.map((text, value) => ({ text, value }))} value={settings.mode} onselect={(mode) => onchange({ mode })} />{/snippet}
    <!-- The same area as the one of the screen (see SiWindow.svelte) -->
    <div bind:clientWidth={areaWidth} bind:clientHeight={areaHeight} role="img" aria-label="Preview" class="flex h-full items-center justify-center overflow-hidden rounded-su bg-black">
        <canvas bind:this={canvas} width="0" height="0" class="shrink-0" style:width="{width}px" style:height="{height}px"></canvas>
    </div>
    <div class="mt-2 flex min-w-95 flex-col gap-1.5">
        <div class="flex items-center gap-2 whitespace-nowrap">
            <SuCheckBox text="Show on Screen" checked={settings.overlay} enabled={!!settings.mode} onselect={(overlay) => onchange({ overlay })} />
            <SuComboBox name="Overlay Style" class="w-32 shrink-0" items={styles} value={settings.style} enabled={!!settings.mode && settings.overlay} onselect={(style) => onchange({ style })} />
            <SuSlider name="Opacity" class="flex-1" max={255} value={settings.opacity} enabled={!!settings.mode && settings.overlay} onmoved={(opacity) => onchange({ opacity })} />
            <SuCheckBox text="Zoom Out" checked={zoomedOut} onselect={onzoom} />
        </div>
        <!-- The height is the one of four rows, so the panel doesn't scroll if the mode changes -->
        <div class="text-small grid h-20 shrink-0 auto-rows-min grid-cols-3 gap-x-6 gap-y-1 whitespace-nowrap">
            {#each rows as { name, color, checked }, i}
                <div class="flex items-center justify-between gap-1">
                    <SuCheckBox text={name} {checked} onselect={(checked) => onselect(i, checked)} />
                    <input type="color" aria-label="Color of {name}" title="Color of {name}" value={color} oninput={(e) => oncolor(i, e.currentTarget.value)}
                           class="border-inset-border focus-visible:outline-accent h-4 w-4 shrink-0 appearance-none overflow-hidden rounded-[3px] border focus-visible:outline-2
                                  [&::-moz-color-swatch]:border-0 [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0">
                </div>
            {:else}
                <p class="text-secondary col-span-3 whitespace-normal">{hint}</p>
            {/each}
        </div>
    </div>
</SiPanel>
