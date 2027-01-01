<!-- See SiC64SIDPanel.qml. If there is more space, the waveform becomes larger. -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import SuSegmentedControl from '../../sulfur/SuSegmentedControl.svelte';
    import SiLight from '../../emulator/inspector/SiLight.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiSection from '../../emulator/inspector/SiSection.svelte';
    import SiValue from '../../emulator/inspector/SiValue.svelte';
    import { formatNumber } from '../../emulator/inspector/numbers';
    import { useC64 } from '../context';

    const { inspector } = useC64().c64;
    const { sid } = $derived(inspector);
    onMount(() => inspector.watch('sid'));

    let canvas: HTMLCanvasElement;
    let width = $state(0);
    let height = $state(0);

    // The waveform is drawn by the core
    onMount(() => {
        const context = canvas.getContext('2d')!;
        let request = requestAnimationFrame(function draw() {
            request = requestAnimationFrame(draw);
            const size = [Math.round(width * devicePixelRatio), Math.round(height * devicePixelRatio)] as const;
            const image = inspector.waveform(...size);
            if (!image) return;
            if (canvas.width !== image.width || canvas.height !== image.height) [canvas.width, canvas.height] = size;
            context.putImageData(image, 0, 0);
        });
        return () => cancelAnimationFrame(request);
    });
</script>

{#snippet lights(items: (readonly [string, boolean])[])}
    <div class="grid grid-cols-2 gap-x-2 leading-3.75">{#each items as [name, on]}<SiLight {name} {on} small />{/each}</div>
{/snippet}

<SiPanel name="sid">
    {#snippet controls()}
        <SuSegmentedControl items={['SID 1', '2', '3', '4']} current={inspector.selectedSid} onselect={(nr) => inspector.select({ selectedSid: nr })} />
    {/snippet}
    <div class="flex h-full min-h-72 min-w-95 flex-col gap-2">
        <div class="grid max-w-140 grid-cols-3 gap-x-3">
            {#each sid.voices as { frequency, pulseWidth, waveform, envelope, gate, test, sync, ring }, i}
                <SiSection title="Voice {i + 1}">
                    {@render lights([['Triangle', !!(waveform & 0x10)], ['Saw', !!(waveform & 0x20)], ['Pulse', !!(waveform & 0x40)], ['Noise', !!(waveform & 0x80)]])}
                    <SiValue name="Frequency" value={frequency} digits={4} /><SiValue name="Width" value={pulseWidth} digits={3} />
                    <span class="flex items-center justify-between gap-1">
                        ADSR:
                        <output aria-label="ADSR" class="bg-inset border-inset-border h-4.75 rounded-su border px-1 font-mono text-[12px] leading-4.25">{envelope.map((value) => formatNumber(value, 1)).join('-')}</output>
                    </span>
                    {@render lights([['Gate', gate], ['Test', test], ['Sync', sync], ['Ring', ring]])}
                </SiSection>
            {/each}
        </div>
        <div class="flex min-h-0 flex-1 gap-3">
            <SiSection title="Volume and Filter" class="w-48 shrink-0">
                <div class="grid grid-cols-2 gap-x-3 gap-y-0.75">
                    <SiValue name="Volume" value={sid.volume} digits={1} /><SiValue name="Cutoff" value={sid.cutoff} digits={3} />
                    <SiValue name="Pot X" value={sid.potX} /><SiValue name="Reson." value={sid.resonance} digits={1} />
                    <SiValue name="Pot Y" value={sid.potY} />
                </div>
                <div class="grid grid-cols-[auto_1fr_1fr_1fr] gap-x-2 leading-3.75">
                    <span class="text-small">Type:</span><SiLight name="Low" on={!!(sid.filterType & 0x10)} small /><SiLight name="Band" on={!!(sid.filterType & 0x20)} small /><SiLight name="High" on={!!(sid.filterType & 0x40)} small />
                    <span class="text-small">Voices:</span>{#each [1, 2, 3] as nr}<SiLight name={String(nr)} on={!!(sid.filteredVoices >> (nr - 1) & 1)} small />{/each}
                </div>
            </SiSection>
            <SiSection title="Waveform" class="flex-1">
                <SuComboBox name="Waveform" items={[{ text: 'Audio out', value: 0 }, { text: 'Selected SID', value: 1 }]} value={inspector.waveformSource} onselect={(source) => inspector.waveformSource = source} />
                <div bind:clientWidth={width} bind:clientHeight={height} class="bg-inset border-inset-border relative min-h-12 flex-1 overflow-hidden rounded-su border">
                    <canvas bind:this={canvas} class="absolute inset-0 size-full"></canvas>
                </div>
            </SiSection>
        </div>
        <span class="text-small truncate leading-3.75">Audio buffer: {sid.bufferLevel} % filled, underflows: {sid.underflows}, overflows: {sid.overflows}</span>
    </div>
</SiPanel>
