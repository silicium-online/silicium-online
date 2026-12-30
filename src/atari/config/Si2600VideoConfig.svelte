<!-- See Si2600VideoConfig.qml -->
<script lang="ts">
    import SuKnob from '../../sulfur/SuKnob.svelte';
    import SuSettingsSection from '../../sulfur/SuSettingsSection.svelte';
    import Si2600ConfigPage from './Si2600ConfigPage.svelte';
    import Si2600Option from './Si2600Option.svelte';
    import type { Option } from '../atari.svelte';
    import { useAtari } from '../context';

    const { atari } = useAtari();
</script>

{#snippet knob(text: string, option: Option, max: number)}
    <SuKnob {text} {max} value={atari.config[option]} onmoved={(value) => atari.setOption(option, value)} />
{/snippet}

<Si2600ConfigPage heading="Video Settings" options={['MON.PALETTE', 'MON.BRIGHTNESS', 'MON.CONTRAST', 'MON.SATURATION',
        'MON.HZOOM', 'MON.VZOOM', 'MON.HCENTER', 'MON.VCENTER', 'VID.WHITE_NOISE']}>
    <div class="grid md:grid-cols-2">
        <SuSettingsSection header="MONITOR">
            <Si2600Option option="MON.PALETTE" label="Palette" items={['Standard Colors', 'Black and White', 'Paper White', 'Green', 'Amber', 'Sepia']} />
            <div class="flex justify-between">
                {@render knob('BRIGHTNESS', 'MON.BRIGHTNESS', 100)}
                {@render knob('CONTRAST', 'MON.CONTRAST', 100)}
                {@render knob('COLOR', 'MON.SATURATION', 100)}
            </div>
        </SuSettingsSection>
        <SuSettingsSection header="GEOMETRY">
            <div class="grid grid-cols-2 justify-items-center gap-4">
                {@render knob('H ZOOM', 'MON.HZOOM', 200)}
                {@render knob('V ZOOM', 'MON.VZOOM', 200)}
                {@render knob('H CENTER', 'MON.HCENTER', 1000)}
                {@render knob('V CENTER', 'MON.VCENTER', 1000)}
            </div>
        </SuSettingsSection>
        <SuSettingsSection header="EFFECTS">
            <Si2600Option option="VID.WHITE_NOISE" label="Off state" items={['Black', 'White noise']} />
        </SuSettingsSection>
    </div>
</Si2600ConfigPage>
