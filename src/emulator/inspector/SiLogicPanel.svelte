<!-- The frame of the logic analyzers. While the machine runs, the diagram always shows the latest cycles. -->
<script lang="ts">
    import { tick, untrack } from 'svelte';
    import SuBarButton from '../../sulfur/SuBarButton.svelte';
    import SuBarGroup from '../../sulfur/SuBarGroup.svelte';
    import SuCheckBox from '../../sulfur/SuCheckBox.svelte';
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import SiNumberField from './SiNumberField.svelte';
    import SiPanel from './SiPanel.svelte';
    import { describe, drawLogic, topHeight, type Diagram, type Phase } from './logic-view';

    // A signal is a probe of the emulator. The probe of the memory needs an address, which may be a preset.
    type Signal = { text: string, probe: number, address?: number };

    let { phases, phasesPerCycle, latest, cycleText, bits, signals, memory, probes, addresses, digits = 4, columnWidth = 34, paused, showsSymbols, onsymbols, onconnect }: {
        phases: (Phase | undefined)[], phasesPerCycle: number,
        latest?: number,                            // Identifies the newest sample
        cycleText: string,
        bits: number[],                             // The size of the values: the address bus, the data bus, and the channels
        signals: Signal[], memory: number,          // The number of the probe that needs an address
        probes: number[], addresses: number[],
        digits?: number,                            // The length of an address
        columnWidth?: number,
        paused: boolean, showsSymbols: boolean,
        onsymbols: (showsSymbols: boolean) => void,
        onconnect: (channel: number, probe: number, address?: number) => void
    } = $props();

    const items = $derived(signals.map(({ text }, value) => ({ text, value })));

    // An address without a name of its own belongs to the entry for the memory
    function signalOf(channel: number) {
        const probe = probes[channel], address = addresses[channel];
        const nr = probe === memory ? signals.findIndex((signal) => signal.address === address) : -1;
        return nr >= 0 ? nr : signals.findIndex((signal) => signal.probe === probe);
    }

    let view: HTMLElement;
    let canvas: HTMLCanvasElement;
    let width = $state(0);
    let height = $state(0);
    let offset = $state(0);
    let pointer = $state.raw<{ x: number, y: number }>();

    const minWidth = 2, maxWidth = 80;
    const diagram: Diagram = $derived({ phases, phasesPerCycle, bits, columnWidth, height, showsSymbols });
    const info = $derived(pointer && height ? describe(diagram, pointer.x + offset, pointer.y) : '');

    $effect(() => {
        if (!width || !height) return;
        const scale = devicePixelRatio, style = getComputedStyle(canvas);
        const size = [Math.round(width * scale), Math.round(height * scale)];
        if (canvas.width !== size[0] || canvas.height !== size[1]) [canvas.width, canvas.height] = size;
        const context = canvas.getContext('2d')!;
        context.setTransform(scale, 0, 0, scale, 0, 0);
        drawLogic(context, diagram, offset, width, { text: style.color, line: style.outlineColor });
    });

    // A paused machine can be browsed, so the diagram only moves if something has been recorded. While the machine runs, the
    // trace always ends at the same position of the beam. Moving it by up to two cycles shows that it is alive.
    $effect(() => {
        void [latest, width];
        const distance = paused ? 0 : Math.random() * 2 * phasesPerCycle * untrack(() => columnWidth);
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
        <SuCheckBox text="Symbolic" checked={showsSymbols} onselect={onsymbols} />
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
                    <span class="leading-8">{cycleText}</span><span class="leading-7.5">Address Bus</span><span class="leading-7.5">Data Bus</span>
                </div>
                {#each probes as probe, channel}
                    <div class="flex min-h-0 flex-1 flex-col items-end justify-center gap-0.5">
                        <SuComboBox name="Channel {channel + 1}" class="w-full" {items} value={signalOf(channel)}
                                    onselect={(nr) => onconnect(channel, signals[nr].probe, signals[nr].address)} />
                        <SiNumberField name="Address of Channel {channel + 1}" value={probe === memory ? addresses[channel] : undefined} {digits} enabled={probe === memory}
                                       class="h-4.5! {digits > 6 ? 'w-21' : digits > 4 ? 'w-18' : 'w-14'} text-center" onselect={(address) => onconnect(channel, memory, address)} />
                    </div>
                {/each}
            </div>
            <div bind:this={view} bind:clientWidth={width} bind:clientHeight={height} onscroll={(e) => offset = e.currentTarget.scrollLeft}
                 role="img" aria-label="Timing Diagram" {onpointermove} onpointerdown={onpointermove} onpointerleave={() => pointer = undefined}
                 class="bg-inset border-inset-border min-w-0 flex-1 overflow-x-scroll overflow-y-hidden rounded-su border">
                <div class="h-full" style:width="{phases.length * columnWidth}px">
                    <canvas bind:this={canvas} class="outline-inset-border sticky left-0 block outline-0" style:width="{width}px" style:height="{height}px"></canvas>
                </div>
            </div>
        </div>
        <output aria-label="Sample" class="text-secondary h-4 shrink-0 truncate font-mono text-[11px] leading-4 whitespace-pre">{info}</output>
    </div>
</SiPanel>
