<!-- See SiC64VideoConfig.qml -->
<script lang="ts">
    import SuKnob from '../../sulfur/SuKnob.svelte';
    import SuSettingsSection from '../../sulfur/SuSettingsSection.svelte';
    import SiC64ConfigPage from './SiC64ConfigPage.svelte';
    import SiC64Option from './SiC64Option.svelte';
    import type { Option } from '../c64.svelte';
    import { useC64 } from '../context';

    const { c64 } = useC64();
</script>

{#snippet knob(text: string, option: Option, max: number)}
    <SuKnob {text} {max} value={c64.config[option]} onmoved={(value) => c64.setOption(option, value)} />
{/snippet}

<SiC64ConfigPage heading="Video Settings" options={['MON.PALETTE', 'MON.BRIGHTNESS', 'MON.CONTRAST', 'MON.SATURATION',
        'MON.HZOOM', 'MON.VZOOM', 'MON.HCENTER', 'MON.VCENTER', 'VID.WHITE_NOISE']}>
    <div class="grid md:grid-cols-2">
        <SuSettingsSection header="MONITOR">
            <SiC64Option option="MON.PALETTE" label="Palette" items={['Standard Colors', 'Black and White', 'Paper White', 'Green', 'Amber', 'Sepia']} />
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
            <SiC64Option option="VID.WHITE_NOISE" label="Off state" items={['Black', 'White noise']} />
        </SuSettingsSection>
    </div>
</SiC64ConfigPage>
