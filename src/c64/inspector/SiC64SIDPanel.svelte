<!-- See SiC64SIDPanel.qml. Like the CIA panel, this one is made for the full height of a column. The waveform fills the rest. -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import SuSegmentedControl from '../../sulfur/SuSegmentedControl.svelte';
    import SiLight from '../../emulator/inspector/SiLight.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiSection from '../../emulator/inspector/SiSection.svelte';
    import SiValue from '../../emulator/inspector/SiValue.svelte';
    import SiWaveform from '../../emulator/inspector/SiWaveform.svelte';
    import { useC64 } from '../context';

    const { inspector } = useC64().c64;
    const { sid } = $derived(inspector);
    onMount(() => inspector.watch('sid'));
</script>

{#snippet lights(items: (readonly [string, boolean])[], columns = '')}
    <div class="grid gap-x-2 gap-y-0.5 {columns}">{#each items as [name, on]}<SiLight {name} {on} />{/each}</div>
{/snippet}

<SiPanel name="sid">
    {#snippet controls()}
        <SuSegmentedControl items={['SID 1', '2', '3', '4']} current={inspector.selectedSid} onselect={(nr) => inspector.select({ selectedSid: nr })} />
    {/snippet}
    <div class="flex h-full max-w-140 min-h-148 min-w-95 flex-col gap-4">
        <div class="grid grid-cols-3 gap-x-3">
            {#each sid.voices as { frequency, pulseWidth, waveform, envelope, gate, test, sync, ring }, i}
                <SiSection title="Voice {i + 1}" class="gap-1.5!">
                    {@render lights([['Triangle', !!(waveform & 0x10)], ['Saw', !!(waveform & 0x20)], ['Pulse', !!(waveform & 0x40)], ['Noise', !!(waveform & 0x80)]])}
                    <div class="my-1 flex flex-col gap-1.5">
                        <SiValue name="Frequency" value={frequency} digits={4} />
                        <SiValue name="Width" value={pulseWidth} digits={3} />
                        {#each envelope as value, k}<SiValue name={['Attack', 'Decay', 'Sustain', 'Release'][k]} {value} digits={1} />{/each}
                    </div>
                    {@render lights([['Gate', gate], ['Test', test], ['Sync', sync], ['Ring', ring]], 'grid-cols-2')}
                </SiSection>
            {/each}
        </div>
        <div class="grid grid-cols-3 gap-x-3">
            <SiSection title="Volume and Pots" class="gap-1.5!">
                <SiValue name="Volume" value={sid.volume} digits={1} />
                <SiValue name="Pot X" value={sid.potX} />
                <SiValue name="Pot Y" value={sid.potY} />
            </SiSection>
            <SiSection title="Filter" class="col-span-2 gap-1.5!">
                <div class="grid grid-cols-2 gap-x-3">
                    <div class="flex flex-col gap-1.5"><SiValue name="Cutoff" value={sid.cutoff} digits={3} /><SiValue name="Resonance" value={sid.resonance} digits={1} /></div>
                    {@render lights(['Low', 'Band', 'High'].flatMap((name, i) => [[name, !!(sid.filterType & 0x10 << i)], [`Voice ${i + 1}`, !!(sid.filteredVoices >> i & 1)]] as const), 'grid-cols-[1fr_auto]')}
                </div>
            </SiSection>
        </div>
        <SiSection title="Waveform" class="min-h-0 flex-1 gap-1.5!">
            <SuComboBox name="Waveform" class="w-36" items={[{ text: 'Audio out', value: 0 }, { text: 'Selected SID', value: 1 }]} value={inspector.waveformSource} onselect={(source) => inspector.waveformSource = source} />
            <SiWaveform draw={(width, height) => inspector.waveform(width, height)} />
            <span class="truncate">Audio buffer: {sid.bufferLevel} % filled, underflows: {sid.underflows}, overflows: {sid.overflows}</span>
        </SiSection>
    </div>
</SiPanel>
