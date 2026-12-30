<!-- See Si2600PerformanceConfig.qml -->
<script lang="ts">
    import SuCheckBox from '../../sulfur/SuCheckBox.svelte';
    import SuSettingsSection from '../../sulfur/SuSettingsSection.svelte';
    import SuSlider from '../../sulfur/SuSlider.svelte';
    import Si2600Check from './Si2600Check.svelte';
    import Si2600ConfigPage from './Si2600ConfigPage.svelte';
    import Si2600Option from './Si2600Option.svelte';
    import { useAtari } from '../context';

    const { atari } = useAtari();

    const config = $derived(atari.config);
    const frames = $derived(config['ATARI.RUN_AHEAD']);
    const collisions = $derived(config['TIA.COLLISIONS']);

    // The players, missiles, ball, and playfield, and the collision bit of each pair. Pairs that don't exist are missing.
    const columns = ['P1', 'M0', 'M1', 'BL', 'PF'];
    const rows: { name: string, bits: (number | undefined)[] }[] = [
        { name: 'P0', bits: [15, 0, 3, 4, 5] },
        { name: 'P1', bits: [, 1, 2, 6, 7] },
        { name: 'M0', bits: [, , 14, 8, 9] },
        { name: 'M1', bits: [, , , 10, 11] },
        { name: 'BL', bits: [, , , , 13] }
    ];
</script>

<Si2600ConfigPage heading="Performance Settings" options={['ATARI.WARP_MODE', 'ATARI.VSYNC', 'ATARI.SPEED_BOOST', 'ATARI.RUN_AHEAD', 'TIA.COLLISIONS']}>
    <div class="grid md:grid-cols-2">
        <div class="min-w-0">
            <SuSettingsSection header="WARP MODE">
                <Si2600Option option="ATARI.WARP_MODE" label="Activation" items={['Never', 'Always']} />
            </SuSettingsSection>
            <SuSettingsSection header="THREADING">
                <Si2600Check option="ATARI.VSYNC" label="Sync mode" text="VSYNC" />
                <SuSlider label="Speed" min={50} max={200} step={5} enabled={!config['ATARI.VSYNC']} value={config['ATARI.SPEED_BOOST']}
                          text="{config['ATARI.SPEED_BOOST']} %" onmoved={(value) => atari.setOption('ATARI.SPEED_BOOST', value)} />
                <SuSlider label={frames < 0 ? 'Run behind' : 'Run ahead'} name="Run ahead" min={-6} max={7} value={frames}
                          text="{Math.abs(frames)} {Math.abs(frames) === 1 ? 'frame' : 'frames'}" onmoved={(value) => atari.setOption('ATARI.RUN_AHEAD', value)} />
            </SuSettingsSection>
        </div>
        <SuSettingsSection header="COLLISION DETECTION">
            <div class="mx-auto grid grid-cols-6 items-center justify-items-center gap-3">
                <span></span>
                {#each columns as column}<span>{column}</span>{/each}
                {#each rows as { name, bits }}
                    <span>{name}</span>
                    {#each bits as bit, i}
                        {#if bit === undefined}
                            <span></span>
                        {:else}
                            <SuCheckBox name="{name} and {columns[i]}" checked={(collisions & 1 << bit) !== 0} onselect={() => atari.setOption('TIA.COLLISIONS', collisions ^ 1 << bit)} />
                        {/if}
                    {/each}
                {/each}
            </div>
        </SuSettingsSection>
    </div>
</Si2600ConfigPage>
