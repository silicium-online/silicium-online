<!-- See SiC64PerformanceConfig.qml -->
<script lang="ts">
    import SuNumberInput from '../../sulfur/SuNumberInput.svelte';
    import SuSettingsSection from '../../sulfur/SuSettingsSection.svelte';
    import SuSlider from '../../sulfur/SuSlider.svelte';
    import SiC64Check from './SiC64Check.svelte';
    import SiC64ConfigPage from './SiC64ConfigPage.svelte';
    import SiC64Option from './SiC64Option.svelte';
    import { useC64 } from '../context';

    const { c64 } = useC64();

    const config = $derived(c64.config);
    const frames = $derived(config['C64.RUN_AHEAD']);
</script>

<SiC64ConfigPage heading="Performance Settings" options={['C64.WARP_MODE', 'C64.WARP_BOOT', 'DRV.POWER_SAVE:0', 'DRV.POWER_SAVE:1', 'VICII.POWER_SAVE', 'SID.POWER_SAVE',
        'VICII.SS_COLLISIONS', 'VICII.SB_COLLISIONS', 'C64.VSYNC', 'C64.SPEED_BOOST', 'C64.RUN_AHEAD']}>
    <div class="grid md:grid-cols-2">
        <SuSettingsSection header="WARP MODE">
            <SiC64Option option="C64.WARP_MODE" label="Activation" items={['During disk activity', 'Never', 'Always']} />
            <SuNumberInput label="Boot for" name="Warp boot" text="seconds in warp mode." max={3600} value={config['C64.WARP_BOOT']}
                           onedited={(value) => c64.setOption('C64.WARP_BOOT', value)} />
        </SuSettingsSection>
        <SuSettingsSection header="SPEED BOOSTERS">
            <SiC64Check option="DRV.POWER_SAVE:0" text="Put drive 8 to sleep when not in use" />
            <SiC64Check option="DRV.POWER_SAVE:1" text="Put drive 9 to sleep when not in use" />
            <SiC64Check option="VICII.POWER_SAVE" text="Reduce frame rate in warp mode" />
            <SiC64Check option="SID.POWER_SAVE" text="Skip audio synthesis in warp mode" />
        </SuSettingsSection>
        <SuSettingsSection header="THREADING">
            <SiC64Check option="C64.VSYNC" label="Sync mode" text="VSYNC" />
            <SuSlider label="Speed" min={50} max={200} step={5} enabled={!config['C64.VSYNC']} value={config['C64.SPEED_BOOST']}
                      text="{config['C64.SPEED_BOOST']} %" onmoved={(value) => c64.setOption('C64.SPEED_BOOST', value)} />
            <SuSlider label={frames < 0 ? 'Run behind' : 'Run ahead'} name="Run ahead" min={-6} max={7} value={frames}
                      text="{Math.abs(frames)} {Math.abs(frames) === 1 ? 'frame' : 'frames'}" onmoved={(value) => c64.setOption('C64.RUN_AHEAD', value)} />
        </SuSettingsSection>
        <SuSettingsSection header="SPRITES">
            <SiC64Check option="VICII.SS_COLLISIONS" text="Detect sprite-sprite collisions" />
            <SiC64Check option="VICII.SB_COLLISIONS" text="Detect sprite-background collisions" />
        </SuSettingsSection>
    </div>
</SiC64ConfigPage>
