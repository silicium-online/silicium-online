<!-- See SiC64DevicesConfig.qml -->
<script lang="ts">
    import SuCheckBox from '../../sulfur/SuCheckBox.svelte';
    import SuNumberInput from '../../sulfur/SuNumberInput.svelte';
    import SuSettingsSection from '../../sulfur/SuSettingsSection.svelte';
    import SuSlider from '../../sulfur/SuSlider.svelte';
    import SuWarning from '../../sulfur/SuWarning.svelte';
    import SiC64Check from './SiC64Check.svelte';
    import SiC64ConfigPage from './SiC64ConfigPage.svelte';
    import SiC64Option from './SiC64Option.svelte';
    import { useC64 } from '../context';

    const { c64 } = useC64();

    const config = $derived(c64.config);
    const hasRom = $derived(!!c64.roms.C64_VC1541);
    const isConnected = (nr: 0 | 1) => !!config[`DRV.CONNECT:${nr}`];
    const isCustom = (nr: 0 | 1) => isConnected(nr) && !config[`DRV.AUTO_CONFIG:${nr}`];
</script>

<SiC64ConfigPage heading="Peripherals Settings" options={['DRV.CONNECT:0', 'DRV.CONNECT:1', 'DRV.TYPE:0', 'DRV.TYPE:1', 'DRV.RAM:0', 'DRV.RAM:1',
        'DRV.PARCABLE:0', 'DRV.PARCABLE:1', 'DRV.AUTO_CONFIG:0', 'DRV.AUTO_CONFIG:1', 'DAT.CONNECT', 'MOUSE.MODEL',
        'AUTOFIRE.ENABLE', 'AUTOFIRE.BURSTS', 'AUTOFIRE.BULLETS', 'AUTOFIRE.DELAY']}>
    <div class="grid md:grid-cols-2">
        {#each [0, 1] as const as nr}
            <SuSettingsSection header="FLOPPY DRIVE {8 + nr}">
                <div class="flex items-center gap-2">
                    <SuCheckBox label="" text="Connected" name="Drive {8 + nr} connected" enabled={hasRom || isConnected(nr)} checked={isConnected(nr)}
                                onselect={(on) => c64.connectDrive(nr, on)} />
                    {#if !hasRom}<SuWarning text="The drive can't be connected because no floppy drive ROM is installed." />{/if}
                </div>
                <SiC64Option option="DRV.AUTO_CONFIG:{nr}" label="Config" name="Drive {8 + nr} config" enabled={isConnected(nr)} items={['Derive from ROM', 'Custom']} values={[1, 0]} />
                <SiC64Option option="DRV.TYPE:{nr}" label="Type" name="Drive {8 + nr} type" enabled={isCustom(nr)} items={['Commodore 1541', 'Commodore 1541C', 'Commodore 1541 II']} />
                <SiC64Option option="DRV.RAM:{nr}" label="Extra RAM" name="Drive {8 + nr} extra RAM" enabled={isCustom(nr)} items={['None', '$8000 - $9FFF', '$6000 - $7FFF', '$4000 - $7FFF']} />
                <SiC64Option option="DRV.PARCABLE:{nr}" label="Cable" name="Drive {8 + nr} parallel cable" enabled={isCustom(nr)} items={['None', 'Standard', 'Dolphin']} />
            </SuSettingsSection>
        {/each}
        <SuSettingsSection header="DATASETTE">
            <SiC64Check option="DAT.CONNECT" label="" text="Connected" />
        </SuSettingsSection>
        <SuSettingsSection header="MOUSE">
            <SiC64Option option="MOUSE.MODEL" label="Type" name="Mouse type" items={['Commodore 1350', 'Commodore 1351', 'Neos', 'Paddle (POTX)', 'Paddle (POTY)', 'Paddle (POTX + POTY)']} />
        </SuSettingsSection>
        <SuSettingsSection header="JOYSTICK">
            <div class="flex items-center gap-2">
                <SuCheckBox label="Auto-fire" name="Auto-fire" checked={!!config['AUTOFIRE.ENABLE']} onselect={(on) => c64.setOption('AUTOFIRE.ENABLE', on ? 1 : 0)} />
                <SuSlider name="Auto-fire delay" class="flex-1" min={1} max={25} enabled={!!config['AUTOFIRE.ENABLE']} value={config['AUTOFIRE.DELAY']}
                          text="{config['AUTOFIRE.DELAY']} frames" onmoved={(value) => c64.setOption('AUTOFIRE.DELAY', value)} />
            </div>
            <div class="flex items-center gap-2">
                <SuCheckBox label="Burst Mode" name="Burst Mode" checked={!!config['AUTOFIRE.BURSTS']} onselect={(on) => c64.setOption('AUTOFIRE.BURSTS', on ? 1 : 0)} />
                <SuNumberInput name="Bullets per burst" text="bullets per burst" min={1} max={1000} enabled={!!config['AUTOFIRE.BURSTS']}
                               value={config['AUTOFIRE.BULLETS']} onedited={(value) => c64.setOption('AUTOFIRE.BULLETS', value)} />
            </div>
        </SuSettingsSection>
    </div>
</SiC64ConfigPage>
