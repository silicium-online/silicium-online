<!-- See Si2600AudioConfig.qml. -->
<script lang="ts">
    import SuKnob from '../../sulfur/SuKnob.svelte';
    import SuSettingsSection from '../../sulfur/SuSettingsSection.svelte';
    import SuSlider from '../../sulfur/SuSlider.svelte';
    import Si2600ConfigPage from './Si2600ConfigPage.svelte';
    import Si2600Option from './Si2600Option.svelte';
    import type { Option } from '../atari.svelte';
    import { useAtari } from '../context';

    const { atari } = useAtari();

    const config = $derived(atari.config);
</script>

{#snippet fader(title: string, option: Option)}
    <div class="text-tiny text-tertiary flex flex-col items-center gap-1">
        <span class="text-small text-secondary">{title}</span>
        <div class="flex h-20 gap-1 pl-5">
            <SuSlider vertical name="{title} volume" value={config[option]} onmoved={(value) => atari.setOption(option, value)} />
            <div class="flex w-4 flex-col justify-between"><span>MAX</span><span>MID</span><span>MIN</span></div>
        </div>
    </div>
{/snippet}

<Si2600ConfigPage heading="Audio Settings" options={['AUD.VOL0', 'AUD.VOL1', 'AUD.PAN0', 'AUD.PAN1', 'AUD.VOL_L', 'AUD.VOL_R',
        'AUD.SAMPLING', 'AUD.ASR', 'AUD.BUFFER_SIZE']}>
    <div class="grid md:grid-cols-2">
        <SuSettingsSection header="AUDIO IN">
            <div class="flex justify-center gap-8">
                {#each [0, 1] as const as nr}
                    <div class="flex flex-col items-center gap-2">
                        {@render fader(`Channel ${nr + 1}`, `AUD.VOL${nr}`)}

                        <!-- The core counts from -100 to 100 -->
                        <SuKnob left="L" right="R" name="Channel {nr + 1} pan" value={50 + config[`AUD.PAN${nr}`] / 2}
                                onmoved={(value) => atari.setOption(`AUD.PAN${nr}`, 2 * (value - 50))} />
                    </div>
                {/each}
            </div>
        </SuSettingsSection>
        <SuSettingsSection header="AUDIO OUT">
            <div class="flex justify-center gap-8">
                {@render fader('Left', 'AUD.VOL_L')}
                {@render fader('Right', 'AUD.VOL_R')}
            </div>
        </SuSettingsSection>
        <SuSettingsSection header="AUDIO SYNTHESIS">
            <Si2600Option option="AUD.SAMPLING" label="Sampling" items={['Averaging', 'Hold', 'Nearest', 'Linear']} values={[3, 0, 1, 2]} />
            <Si2600Option option="AUD.ASR" label="Sample rate" items={['Constant', 'Adaptive (ASR)']} />
            <SuSlider label="Capacity" min={4096} max={65536} step={1024} value={config['AUD.BUFFER_SIZE']} text="{config['AUD.BUFFER_SIZE']} samples"
                      onmoved={(value) => atari.setOption('AUD.BUFFER_SIZE', value)} />
        </SuSettingsSection>
    </div>
</Si2600ConfigPage>
