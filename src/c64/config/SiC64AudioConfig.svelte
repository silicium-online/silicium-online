<!-- See SiC64AudioConfig.qml. The sounds of the drives are not emulated, so their volumes are not shown. -->
<script lang="ts">
    import SuKnob from '../../sulfur/SuKnob.svelte';
    import SuSettingsSection from '../../sulfur/SuSettingsSection.svelte';
    import SuSlider from '../../sulfur/SuSlider.svelte';
    import SiC64Check from './SiC64Check.svelte';
    import SiC64ConfigPage from './SiC64ConfigPage.svelte';
    import SiC64Option from './SiC64Option.svelte';
    import type { Option } from '../c64.svelte';
    import { useC64 } from '../context';

    const { c64 } = useC64();

    const config = $derived(c64.config);
</script>

{#snippet fader(title: string, option: Option)}
    <div class="text-tiny text-tertiary flex flex-col items-center gap-1">
        <span class="text-small text-secondary">{title}</span>
        <div class="flex h-20 gap-1 pl-5">
            <SuSlider vertical name="{title} volume" value={config[option]} onmoved={(value) => c64.setOption(option, value)} />
            <div class="flex w-4 flex-col justify-between"><span>MAX</span><span>MID</span><span>MIN</span></div>
        </div>
    </div>
{/snippet}

<SiC64ConfigPage heading="Audio Settings" options={['AUD.VOL0', 'AUD.VOL1', 'AUD.VOL2', 'AUD.VOL3', 'AUD.PAN0', 'AUD.PAN1', 'AUD.PAN2', 'AUD.PAN3', 'AUD.VOLL', 'AUD.VOLR',
        'SID.FILTER', 'SID.SAMPLING', 'AUD.ASR', 'AUD.BUFFER_SIZE']}>
    <div class="grid md:grid-cols-2">
        <SuSettingsSection header="AUDIO IN">
            <div class="flex justify-between">
                {#each [0, 1, 2, 3] as const as nr}
                    <div class="flex flex-col items-center gap-2">
                        {@render fader(`Channel ${nr + 1}`, `AUD.VOL${nr}`)}

                        <!-- The core counts from right to left -->
                        <SuKnob left="L" right="R" name="Channel {nr + 1} pan" value={100 - config[`AUD.PAN${nr}`] / 4}
                                onmoved={(value) => c64.setOption(`AUD.PAN${nr}`, 4 * (100 - value))} />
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
            <SiC64Check option="SID.FILTER" label="Filter" text="Emulate the audio filter" />
            <SiC64Option option="SID.SAMPLING" label="Sampling" items={['Nearest', 'Interpolate', 'Resample']} />
            <SiC64Option option="AUD.ASR" label="Sample rate" items={['Constant', 'Adaptive (ASR)']} />
            <SuSlider label="Capacity" min={4096} max={65536} step={1024} value={config['AUD.BUFFER_SIZE']} text="{config['AUD.BUFFER_SIZE']} samples"
                      onmoved={(value) => c64.setOption('AUD.BUFFER_SIZE', value)} />
        </SuSettingsSection>
    </div>
</SiC64ConfigPage>
