<!-- See SiAmCompatibilityConfig.qml -->
<script lang="ts">
    import SuSettingsSection from '../../sulfur/SuSettingsSection.svelte';
    import SuSlider from '../../sulfur/SuSlider.svelte';
    import SiAmCheck from './SiAmCheck.svelte';
    import SiAmConfigPage from './SiAmConfigPage.svelte';
    import SiAmOption from './SiAmOption.svelte';
    import { useAmiga } from '../context';

    const { amiga } = useAmiga();

    const accuracy = $derived(amiga.config['BLITTER.ACCURACY']);
</script>

<SiAmConfigPage heading="Compatibility Settings" options={['DC.SPEED', 'DRIVE.MECHANICS', 'DC.LOCK_DSKSYNC', 'DC.AUTO_DSKSYNC', 'MEM.SLOW_RAM_MIRROR', 'CIA.TODBUG',
        'AGNUS.PTR_DROPS', 'KBD.ACCURACY', 'CIA.ECLOCK_SYNCING', 'MEM.SLOW_RAM_DELAY', 'BLITTER.ACCURACY', 'CLX_SPR_SPR', 'CLX_SPR_PLF', 'CLX_PLF_PLF']}>
    <div class="grid md:grid-cols-2">
        <SuSettingsSection header="FLOPPY DRIVES">
            <SiAmOption option="DC.SPEED" label="Speed" items={['Turbo', 'Original', '2x', '4x', '8x']} values={[-1, 1, 2, 4, 8]} />
            <SiAmCheck option="DRIVE.MECHANICS" label="" text="Emulate mechanical delays" />
            <SiAmCheck option="DC.LOCK_DSKSYNC" label="Piracy" text="Ignore writes to DSKSYNC" />
            <SiAmCheck option="DC.AUTO_DSKSYNC" label="" text="Always find a SYNC mark" />
        </SuSettingsSection>
        <SuSettingsSection header="CHIPSET FEATURES">
            <SiAmCheck option="MEM.SLOW_RAM_MIRROR" text="Emulate Slow Ram mirror" />
            <SiAmCheck option="CIA.TODBUG" text="Emulate TOD bug" />
            <SiAmCheck option="AGNUS.PTR_DROPS" text="Emulate dropped register writes" />
        </SuSettingsSection>
        <SuSettingsSection header="KEYBOARD">
            <SiAmCheck option="KBD.ACCURACY" label="Protocol" text="Transmit keycodes bit by bit" />
        </SuSettingsSection>
        <SuSettingsSection header="TIMING">
            <SiAmCheck option="CIA.ECLOCK_SYNCING" text="Sync CIA accesses with E-clock" />
            <SiAmCheck option="MEM.SLOW_RAM_DELAY" text="Emulate Slow Ram bus delays" />
        </SuSettingsSection>
        <SuSettingsSection header="BLITTER ACCURACY">
            <div class="flex h-25 gap-2">
                <div class="flex flex-col justify-between"><span>2</span><span>1</span><span>0</span></div>
                <SuSlider vertical name="Blitter accuracy" max={2} value={accuracy} onmoved={(value) => amiga.setOption('BLITTER.ACCURACY', value)} />
                <div class="flex flex-col justify-around">
                    <span class={accuracy >= 2 ? '' : 'text-tertiary'}>Move data word by word</span>
                    <span class={accuracy >= 1 ? '' : 'text-tertiary'}>Use up bus cycles</span>
                </div>
            </div>
        </SuSettingsSection>
        <SuSettingsSection header="SPRITES">
            <SiAmCheck option="CLX_SPR_SPR" text="Detect Sprite-Sprite collisions" />
            <SiAmCheck option="CLX_SPR_PLF" text="Detect Sprite-Playfield collisions" />
            <SiAmCheck option="CLX_PLF_PLF" text="Detect Playfield-Playfield collisions" />
        </SuSettingsSection>
    </div>
</SiAmConfigPage>
