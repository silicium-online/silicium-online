<!-- The frame of the XRay views. If there is more space, the preview becomes larger. -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SuCheckBox from '../../sulfur/SuCheckBox.svelte';
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import SuSlider from '../../sulfur/SuSlider.svelte';
    import { screenSize } from '../screen-size';
    import SiPanel from './SiPanel.svelte';

    type Settings = { mode: number, overlay: boolean, style: number, opacity: number };

    let { settings, modes, hint, rows, ratio, stacked = false, zoomedOut, image, onchange, onselect, oncolor, onzoom }: {
        settings: Settings,
        modes: string[],
        hint?: string,                                                  // Shown if the mode has no rows
        rows: { name: string, color: string, checked: boolean }[],      // What the current mode can show
        ratio?: number,                                                 // The shape of the picture, if its pixels are no squares
        stacked?: boolean,                                              // The preview covers the whole panel, which scrolls down to the controls
        zoomedOut: boolean,
        image: () => ImageData | undefined,
        onchange: (values: Partial<Settings>) => void,
        onselect: (row: number, checked: boolean) => void,
        oncolor: (row: number, color: string) => void,
        onzoom: (zoomedOut: boolean) => void
    } = $props();

    // Ordered as in DmaDisplayMode
    const styles = ['Foreground', 'Background', 'Mixed Layers'].map((text, value) => ({ text, value }));

    let canvas = $state.raw<HTMLCanvasElement>()!;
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
    {#if stacked}
        <!-- The same area as the one of the screen (see SiWindow.svelte) -->
        <div bind:clientWidth={areaWidth} bind:clientHeight={areaHeight} role="img" aria-label="Preview" class="flex h-full items-center justify-center overflow-hidden rounded-su bg-black">
            <canvas bind:this={canvas} width="0" height="0" class="shrink-0" style:width="{width}px" style:height="{height}px"></canvas>
        </div>
        <div class="mt-2 flex min-w-95 flex-col gap-1.5">
            <div class="flex items-center gap-2 whitespace-nowrap">
                {@render showOnScreen()}{@render overlay('w-32')}{@render zoomOut()}
            </div>
            <!-- The height is the one of four rows, so the panel doesn't scroll if the mode changes -->
            <div class="text-small grid h-19 shrink-0 auto-rows-min grid-cols-3 gap-x-6 gap-y-1 whitespace-nowrap">
                {#each rows as _, i}
                    <div class="flex items-center justify-between gap-1">{@render row(i, 'w-4')}</div>
                {:else}
                    <p class="text-secondary col-span-3 whitespace-normal">{hint}</p>
                {/each}
            </div>
        </div>
    {:else}
        <div class="flex h-full min-h-60 min-w-90 gap-3">
            <div class="flex w-38 shrink-0 flex-col gap-1">
                {#each rows as _, i}
                    <div class="flex items-center justify-between gap-1">{@render row(i, 'w-7')}</div>
                {:else}
                    <p class="text-secondary">{hint}</p>
                {/each}
            </div>
            <div class="flex min-w-0 flex-1 flex-col gap-1.5">
                <div role="img" aria-label="Preview" class="[container-type:size] border-inset-border relative min-h-0 flex-1 overflow-hidden rounded-su border bg-black">
                    <canvas bind:this={canvas} width="0" height="0" class={ratio ? 'absolute inset-0 m-auto' : 'absolute inset-0 size-full object-contain'}
                            style:width={ratio && `min(100cqw, ${100 * ratio}cqh)`} style:aspect-ratio={ratio}></canvas>
                </div>
                <div class="flex justify-between gap-2">{@render showOnScreen()}{@render zoomOut()}</div>
                <div class="flex gap-2">{@render overlay('w-32')}</div>
            </div>
        </div>
    {/if}
</SiPanel>

{#snippet row(i: number, width: string)}
    {const { name, color, checked } = $derived(rows[i])}
    <SuCheckBox text={name} {checked} onselect={(checked) => onselect(i, checked)} />
    <input type="color" aria-label="Color of {name}" title="Color of {name}" value={color} oninput={(e) => oncolor(i, e.currentTarget.value)}
           class="border-inset-border focus-visible:outline-accent h-4 {width} shrink-0 appearance-none overflow-hidden rounded-[3px] border focus-visible:outline-2
                  [&::-moz-color-swatch]:border-0 [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0">
{/snippet}

{#snippet showOnScreen()}<SuCheckBox text="Show on Screen" checked={settings.overlay} enabled={!!settings.mode} onselect={(overlay) => onchange({ overlay })} />{/snippet}
{#snippet zoomOut()}<SuCheckBox text="Zoom Out" checked={zoomedOut} onselect={onzoom} />{/snippet}

{#snippet overlay(width: string)}
    <SuComboBox name="Overlay Style" class="{width} shrink-0" items={styles} value={settings.style} enabled={!!settings.mode && settings.overlay} onselect={(style) => onchange({ style })} />
    <SuSlider name="Opacity" class="flex-1" max={255} value={settings.opacity} enabled={!!settings.mode && settings.overlay} onmoved={(opacity) => onchange({ opacity })} />
{/snippet}
