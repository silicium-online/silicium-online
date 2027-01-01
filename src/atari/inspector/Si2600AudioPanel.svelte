<!-- See Si2600AudioPanel.qml. If there is more space, the waveforms become larger. -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiSection from '../../emulator/inspector/SiSection.svelte';
    import SiWaveform from '../../emulator/inspector/SiWaveform.svelte';
    import { useAtari } from '../context';
    import Si2600Register from './Si2600Register.svelte';

    const { inspector } = useAtari().atari;
    const { tia, waveformSource } = $derived(inspector);
    onMount(() => inspector.watch('tia'));

    const units = [['AUDV0', 'AUDF0', 'AUDC0'], ['AUDV1', 'AUDF1', 'AUDC1']] as const;
</script>

{#snippet shiftRegister(bits: number, value: number)}
    <span class="text-small flex items-center gap-1.5">
        <span class="mr-auto">{bits}-bit shifter:</span>
        <span class="flex gap-1" role="img" aria-label="{bits}-bit shifter: {value.toString(2).padStart(bits, '0')}">
            {#each Array(bits).keys() as i}<span class="size-2.5 rounded-[3px] border {value >> i & 1 ? 'bg-accent border-accent' : 'bg-inset border-inset-border'}"></span>{/each}
        </span>
    </span>
{/snippet}

<SiPanel name="audio">
    {#snippet controls()}
        <SuComboBox name="Waveforms" class="max-w-36 flex-1" items={[{ text: 'Audio units', value: 0 }, { text: 'Audio out', value: 1 }]} value={waveformSource} onselect={(source) => inspector.waveformSource = source} />
    {/snippet}
    <div class="flex h-full min-h-60 min-w-95 flex-col gap-2">
        <div class="grid min-h-0 flex-1 grid-cols-2 gap-x-4">
            {#each units as names, nr}
                <SiSection title="Audio Unit {nr}">
                    {#each names as name}<Si2600Register {name} />{/each}
                    {@render shiftRegister(5, tia.poly5[nr])}{@render shiftRegister(4, tia.poly4[nr])}
                    <span class="text-small mt-1 leading-3.75">{waveformSource ? nr ? 'Right output' : 'Left output' : 'Waveform'}</span>
                    <SiWaveform draw={(width, height) => inspector.waveform(nr, width, height)} />
                </SiSection>
            {/each}
        </div>
        <span class="text-small truncate leading-3.75">Audio buffer: {tia.bufferLevel} % filled, underflows: {tia.underflows}, overflows: {tia.overflows}</span>
    </div>
</SiPanel>
