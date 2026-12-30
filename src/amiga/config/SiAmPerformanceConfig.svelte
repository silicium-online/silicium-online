<!-- See SiAmPerformanceConfig.qml -->
<script lang="ts">
    import SuNumberInput from '../../sulfur/SuNumberInput.svelte';
    import SuSettingsSection from '../../sulfur/SuSettingsSection.svelte';
    import SuSlider from '../../sulfur/SuSlider.svelte';
    import SiAmCheck from './SiAmCheck.svelte';
    import SiAmConfigPage from './SiAmConfigPage.svelte';
    import SiAmOption from './SiAmOption.svelte';
    import { useAmiga } from '../context';

    const { amiga } = useAmiga();

    const config = $derived(amiga.config);
    const frames = $derived(config['AMIGA.RUN_AHEAD']);
</script>

<SiAmConfigPage heading="Performance Settings" options={['AMIGA.WARP_MODE', 'AMIGA.WARP_BOOT', 'CIA.IDLE_SLEEP', 'AUD.FASTPATH', 'DENISE.FRAME_SKIPPING',
                                                         'AMIGA.VSYNC', 'AMIGA.SPEED_BOOST', 'AMIGA.RUN_AHEAD']}>
    <div class="grid md:grid-cols-2">
        <SuSettingsSection header="WARP MODE">
            <SiAmOption option="AMIGA.WARP_MODE" label="Activation" items={['During disk activity', 'Never', 'Always']} />
            <SuNumberInput label="Boot for" name="Warp boot" text="seconds in warp mode." max={3600} value={config['AMIGA.WARP_BOOT']}
                           onedited={(value) => amiga.setOption('AMIGA.WARP_BOOT', value)} />
        </SuSettingsSection>
        <SuSettingsSection header="SPEED BOOSTERS">
            <SiAmCheck option="CIA.IDLE_SLEEP" text="Put idle CIAs to sleep" />
            <SiAmCheck option="AUD.FASTPATH" text="Put idle audio backend to sleep" />
            <SiAmCheck option="DENISE.FRAME_SKIPPING" on={16} text="Reduce frame rate in warp mode" />
        </SuSettingsSection>
        <SuSettingsSection header="THREADING">
            <SiAmCheck option="AMIGA.VSYNC" label="Sync mode" text="VSYNC" />
            <SuSlider label="Speed" min={50} max={200} step={5} enabled={!config['AMIGA.VSYNC']} value={config['AMIGA.SPEED_BOOST']}
                      text="{config['AMIGA.SPEED_BOOST']} %" onmoved={(value) => amiga.setOption('AMIGA.SPEED_BOOST', value)} />
            <SuSlider label={frames < 0 ? 'Run behind' : 'Run ahead'} name="Run ahead" min={-6} max={7} value={frames}
                      text="{Math.abs(frames)} {Math.abs(frames) === 1 ? 'frame' : 'frames'}" onmoved={(value) => amiga.setOption('AMIGA.RUN_AHEAD', value)} />
        </SuSettingsSection>
    </div>
</SiAmConfigPage>
