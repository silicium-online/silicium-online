<!-- See SiAmAudioConfig.qml. The sounds of the drives are not emulated, so their volumes are not shown. -->
<script lang="ts">
    import SuKnob from '../../sulfur/SuKnob.svelte';
    import SuSettingsSection from '../../sulfur/SuSettingsSection.svelte';
    import SuSlider from '../../sulfur/SuSlider.svelte';
    import SiAmConfigPage from './SiAmConfigPage.svelte';
    import SiAmOption from './SiAmOption.svelte';
    import type { Option } from '../amiga.svelte';
    import { useAmiga } from '../context';

    const { amiga } = useAmiga();

    const config = $derived(amiga.config);
</script>

{#snippet fader(title: string, option: Option)}
    <div class="text-tiny text-tertiary flex flex-col items-center gap-1">
        <span class="text-small text-secondary">{title}</span>
        <div class="flex h-20 gap-1 pl-5">
            <SuSlider vertical name="{title} volume" value={config[option]} onmoved={(value) => amiga.setOption(option, value)} />
            <div class="flex w-4 flex-col justify-between"><span>MAX</span><span>MID</span><span>MIN</span></div>
        </div>
    </div>
{/snippet}

<SiAmConfigPage heading="Audio Settings" options={['AUD.VOL0', 'AUD.VOL1', 'AUD.VOL2', 'AUD.VOL3', 'AUD.PAN0', 'AUD.PAN1', 'AUD.PAN2', 'AUD.PAN3', 'AUD.VOLL', 'AUD.VOLR',
        'AUD.SAMPLING_METHOD', 'AUD.ASR', 'AUD.BUFFER_SIZE', 'AUD.FILTER_TYPE', 'AUD.FASTPATH']}>
    <div class="grid md:grid-cols-2">
        <SuSettingsSection header="AUDIO IN">
            <div class="flex justify-between">
                {#each [0, 1, 2, 3] as const as nr}
                    <div class="flex flex-col items-center gap-2">
                        {@render fader(`Channel ${nr + 1}`, `AUD.VOL${nr}`)}

                        <!-- The core counts from right to left -->
                        <SuKnob left="L" right="R" name="Channel {nr + 1} pan" value={100 - config[`AUD.PAN${nr}`] / 4}
                                onmoved={(value) => amiga.setOption(`AUD.PAN${nr}`, 4 * (100 - value))} />
                    </div>
                {/each}
            </div>
        </SuSettingsSection>
        <SuSettingsSection header="AUDIO OUT">
            <div class="flex justify-center gap-8">
                {@render fader('Left', 'AUD.VOLL')}
                {@render fader('Right', 'AUD.VOLR')}
            </div>
        </SuSettingsSection>
        <SuSettingsSection header="AUDIO SYNTHESIS">
            <SiAmOption option="AUD.SAMPLING_METHOD" label="Sampling" items={['Latest sample', 'Nearest neighbor', 'Linear interpolation']} />
            <SiAmOption option="AUD.ASR" label="Sample rate" items={['Constant', 'Adaptive (ASR)']} />
            <SuSlider label="Capacity" min={4096} max={65536} step={1024} value={config['AUD.BUFFER_SIZE']} text="{config['AUD.BUFFER_SIZE']} samples"
                      onmoved={(value) => amiga.setOption('AUD.BUFFER_SIZE', value)} />
        </SuSettingsSection>
        <SuSettingsSection header="AUDIO FILTER">
            <SiAmOption option="AUD.FILTER_TYPE" label="Type" items={['None', 'A500', 'A1000', 'A1200', 'Low', 'LED', 'High']} />
        </SuSettingsSection>
    </div>
</SiAmConfigPage>
