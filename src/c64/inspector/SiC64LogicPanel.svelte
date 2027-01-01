<!-- See SiC64LogicAnalyzerPanel.qml. While the machine runs, the diagram always shows the latest cycles. -->
<script lang="ts">
    import { onMount, tick, untrack } from 'svelte';
    import SuBarButton from '../../sulfur/SuBarButton.svelte';
    import SuBarGroup from '../../sulfur/SuBarGroup.svelte';
    import SuCheckBox from '../../sulfur/SuCheckBox.svelte';
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import SiNumberField from '../../emulator/inspector/SiNumberField.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import { useC64 } from '../context';
    import { columnCount, describe, drawLogic, topHeight } from './logic-view';

    const { c64 } = useC64();
    const { inspector } = c64;
    const { logic } = $derived(inspector);
    onMount(() => inspector.watch('logic'));

    // The signals. Except for the memory, they are numbered as in Probe.
    const memory = 1;
    const presets: { text: string, probe: number, address?: number }[] = [
        { text: 'None', probe: 0 }, { text: 'Memory', probe: memory },
        { text: 'IRQ', probe: 2 }, { text: 'NMI', probe: 3 }, { text: 'RDY', probe: 4 }, { text: 'BA', probe: 5 }, { text: 'AEC', probe: 6 },
        { text: 'Bad Line', probe: 7 }, { text: 'R/W', probe: 8 },
        ...([
            ['VIC Control 1', 0xD011], ['VIC Raster', 0xD012], ['VIC Control 2', 0xD016], ['VIC Memory Setup', 0xD018], ['VIC IRQ Flags', 0xD019],
            ['VIC IRQ Mask', 0xD01A], ['VIC Border Color', 0xD020], ['VIC Background', 0xD021], ['SID Oscillator 3', 0xD41B], ['SID Envelope 3', 0xD41C],
            ['CIA1 Port A', 0xDC00], ['CIA1 Port B', 0xDC01], ['CIA1 Timer A Lo', 0xDC04], ['CIA1 Timer A Hi', 0xDC05],
            ['CIA2 Port A', 0xDD00], ['CIA2 Port B', 0xDD01], ['Processor Port', 0x0001]
        ] as const).map(([text, address]) => ({ text, probe: memory, address }))
    ];
    const items = presets.map(({ text }, value) => ({ text, value }));

    // An address without a name of its own belongs to the entry for the memory
    function presetOf(channel: number) {
        const probe = logic.probes[channel], address = logic.addresses[channel];
        const nr = probe === memory ? presets.findIndex((preset) => preset.address === address) : -1;
        return nr >= 0 ? nr : presets.findIndex((preset) => preset.probe === probe);
    }

    let view: HTMLElement;
    let canvas: HTMLCanvasElement;
    let width = $state(0);
    let height = $state(0);
    let offset = $state(0);
    let columnWidth = $state(34);
    let pointer = $state.raw<{ x: number, y: number }>();

    const minWidth = 2, maxWidth = 80;
    const diagram = $derived({ samples: logic.samples, probes: logic.probes, columnWidth, height, showsSymbols: inspector.showsSymbols });
    const info = $derived(pointer && height ? describe(diagram, pointer.x + offset, pointer.y) : '');

    $effect(() => {
        if (!width || !height) return;
        const scale = devicePixelRatio, style = getComputedStyle(canvas);
        const size = [Math.round(width * scale), Math.round(height * scale)];
        if (canvas.width !== size[0] || canvas.height !== size[1]) [canvas.width, canvas.height] = size;
        const context = canvas.getContext('2d')!;
        context.setTransform(scale, 0, 0, scale, 0, 0);
        drawLogic(context, diagram, offset, width, { text: style.color, line: style.outlineColor, access: inspector.xray.colors });
    });

    // A paused machine can be browsed, so the diagram only moves if something has been recorded. While the machine runs, the
    // trace always ends at the same position of the beam. Moving it by up to two cycles shows that it is alive.
    const latest = $derived(logic.samples.at(-1)?.clock);
    $effect(() => {
        void [latest, width];
        const distance = c64.paused ? 0 : Math.random() * 4 * untrack(() => columnWidth);
        view.scrollLeft = view.scrollWidth - view.clientWidth - distance;
    });

    // Keeps the center of the visible part
    async function zoom(factor: number) {
        const center = (offset + width / 2) / columnWidth;
        columnWidth = Math.max(minWidth, Math.min(maxWidth, columnWidth * factor));
        await tick();
        view.scrollLeft = center * columnWidth - width / 2;
    }

    const scrollTo = (end: 0 | 1) => view.scrollLeft = end * view.scrollWidth;

    function onpointermove(e: PointerEvent) {
        const { left, top } = canvas.getBoundingClientRect();
        pointer = { x: e.clientX - left, y: e.clientY - top };
    }
</script>

<SiPanel name="logic">
    {#snippet controls()}
        <SuCheckBox text="Symbolic" checked={inspector.showsSymbols} onselect={(value) => inspector.showSymbols(value)} />
        <div class="small:gap-2 flex gap-1">
            <SuBarGroup>
                <SuBarButton symbol="minus" text="Zoom Out" right enabled={columnWidth > minWidth} onclick={() => zoom(1 / 1.5)} />
                <SuBarButton symbol="plus" text="Zoom In" right enabled={columnWidth < maxWidth} onclick={() => zoom(1.5)} />
            </SuBarGroup>
            <SuBarGroup>
                <SuBarButton symbol="arrow-line-left" text="Oldest Cycle" right onclick={() => scrollTo(0)} />
                <SuBarButton symbol="arrow-line-right" text="Latest Cycle" right onclick={() => scrollTo(1)} />
            </SuBarGroup>
        </div>
    {/snippet}
    <div class="flex h-full min-h-70 min-w-80 flex-col gap-1">
        <div class="flex min-h-0 flex-1 gap-1.5">
            <div class="flex w-28 shrink-0 flex-col pt-px text-right" style:height="{height + 1}px">
                <div class="flex shrink-0 flex-col" style:height="{topHeight}px">
                    <span class="leading-8">Cycle</span><span class="leading-7.5">Address Bus</span><span class="leading-7.5">Data Bus</span>
                </div>
                {#each logic.probes as probe, channel}
                    <div class="flex min-h-0 flex-1 flex-col items-end justify-center gap-0.5">
                        <SuComboBox name="Channel {channel + 1}" class="w-full" {items} value={presetOf(channel)}
                                    onselect={(nr) => inspector.connect(channel, presets[nr].probe, presets[nr].address)} />
                        <SiNumberField name="Address of Channel {channel + 1}" value={probe === memory ? logic.addresses[channel] : undefined} digits={4} enabled={probe === memory}
                                       class="h-4.5! w-14 text-center" onselect={(address) => inspector.connect(channel, memory, address)} />
                    </div>
                {/each}
            </div>
            <div bind:this={view} bind:clientWidth={width} bind:clientHeight={height} onscroll={() => offset = view.scrollLeft}
                 role="img" aria-label="Timing Diagram" {onpointermove} onpointerdown={onpointermove} onpointerleave={() => pointer = undefined}
                 class="bg-inset border-inset-border min-w-0 flex-1 overflow-x-scroll overflow-y-hidden rounded-su border">
                <div class="h-full" style:width="{columnCount * columnWidth}px">
                    <canvas bind:this={canvas} class="outline-inset-border sticky left-0 block outline-0" style:width="{width}px" style:height="{height}px"></canvas>
                </div>
            </div>
        </div>
        <output aria-label="Sample" class="text-secondary h-4 shrink-0 truncate font-mono text-[11px] leading-4 whitespace-pre">{info}</output>
    </div>
</SiPanel>
