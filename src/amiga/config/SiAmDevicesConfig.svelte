<!-- See SiAmDevicesConfig.qml -->
<script lang="ts">
    import SuCheckBox from '../../sulfur/SuCheckBox.svelte';
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import SuNumberInput from '../../sulfur/SuNumberInput.svelte';
    import SuSettingsSection from '../../sulfur/SuSettingsSection.svelte';
    import SuSlider from '../../sulfur/SuSlider.svelte';
    import SuWarning from '../../sulfur/SuWarning.svelte';
    import SiAmConfigPage from './SiAmConfigPage.svelte';
    import SiAmOption from './SiAmOption.svelte';
    import type { Option } from '../amiga.svelte';
    import { useAmiga } from '../context';

    const { amiga, actions } = useAmiga();

    const config = $derived(amiga.config);
    const locked = $derived(amiga.poweredOn);

    const nrs = [0, 1, 2, 3] as const;
    const options: Option[] = [
        ...nrs.flatMap((nr): Option[] => [`DRIVE.CONNECT:${nr}`, `DRIVE.TYPE:${nr}`, `HDC.CONNECT:${nr}`, `HDC.TYPE:${nr}`]),
        'JOY.TYPE:0', 'JOY.TYPE:1', 'JOY.AUTOFIRE', 'JOY.AUTOFIRE_BURSTS', 'JOY.AUTOFIRE_BULLETS', 'JOY.AUTOFIRE_DELAY', 'SER.DEVICE'];

    // The drives form a chain, so all drives behind a missing one are missing, too
    function connectFloppyDrive(nr: number, on: boolean) {
        const affected = nrs.filter((i) => i === nr || !on && i > nr);
        actions.configureDrives(Object.fromEntries(affected.map((i) => [`DRIVE.CONNECT:${i}`, on ? 1 : 0])));
    }

    // Checks if the motherboard has a port for the hard drive (1 = IDE, 2 = SCSI)
    function isAvailable(type: number, nr: number) {
        const board = config['MOBO.MODEL'];
        return type === 1 ? [2, 6, 8].includes(board) && nr < 2 : type === 2 ? board === 7 : true;
    }
    const warning = (type: number) => `The selected motherboard has no ${type === 2 ? 'SCSI' : 'IDE'} port${type === 1 && isAvailable(1, 0) ? ' for this drive' : ''
        }. The drive is connected to the Zorro board.`;

    // The browser has nothing the other devices could be connected to
    const serialDevices = ['No device', 'Null modem', 'Loopback', 'RetroShell', 'Commander', 'MIDI'].map((text, value) =>
        ({ text, value, enabled: value === 0 || value === 2 }));
</script>

<SiAmConfigPage heading="Peripherals Settings" {options} locks>
    <div class="grid md:grid-cols-2">
        <SuSettingsSection header="FLOPPY DRIVES">
            <div class="flex flex-col gap-2">
                {#each nrs as nr}
                    <div class="flex items-center gap-2">
                        <SuCheckBox label="Df{nr}" name="Df{nr} connected" enabled={!locked && nr > 0} checked={!!config[`DRIVE.CONNECT:${nr}`]}
                                    onselect={(on) => connectFloppyDrive(nr, on)} />
                        <SiAmOption option="DRIVE.TYPE:{nr}" name="Df{nr}" enabled={!locked && !!config[`DRIVE.CONNECT:${nr}`]} items={['3.5" DD', '3.5" HD', '5.25" DD']} />
                    </div>
                {/each}
            </div>
        </SuSettingsSection>
        <SuSettingsSection header="HARD DRIVES">
            <div class="flex flex-col gap-2">
                {#each nrs as nr}
                    <div class="flex items-center gap-2">
                        <SuCheckBox label="Hd{nr}" name="Hd{nr} connected" enabled={!locked} checked={!!config[`HDC.CONNECT:${nr}`]}
                                    onselect={(on) => actions.configureDrives({ [`HDC.CONNECT:${nr}`]: on ? 1 : 0 })} />
                        <SuComboBox name="Hd{nr}" class="flex-1" enabled={!locked && !!config[`HDC.CONNECT:${nr}`]} value={config[`HDC.TYPE:${nr}`]}
                                    items={[[1, 'IDE'] as const, [2, 'SCSI'] as const, [0, 'Zorro board'] as const].map(([value, text]) => ({ text, value, enabled: isAvailable(value, nr) }))}
                                    onselect={(value) => amiga.setOption(`HDC.TYPE:${nr}`, value)} />
                        {#if !isAvailable(config[`HDC.TYPE:${nr}`], nr)}<SuWarning text={warning(config[`HDC.TYPE:${nr}`])} />{/if}
                    </div>
                {/each}
            </div>
        </SuSettingsSection>
        <SuSettingsSection header="JOYSTICK">
            <SiAmOption option="JOY.TYPE:0" label="Game 1" items={['Joystick', 'CD32 pad']} />
            <SiAmOption option="JOY.TYPE:1" label="Game 2" items={['Joystick', 'CD32 pad']} />
            <div class="flex items-center gap-2">
                <SuCheckBox label="Auto-fire" name="Auto-fire" checked={!!config['JOY.AUTOFIRE']} onselect={(on) => amiga.setOption('JOY.AUTOFIRE', on ? 1 : 0)} />
                <SuSlider name="Auto-fire delay" class="flex-1" min={1} max={25} enabled={!!config['JOY.AUTOFIRE']} value={config['JOY.AUTOFIRE_DELAY']}
                          text="{config['JOY.AUTOFIRE_DELAY']} frames" onmoved={(value) => amiga.setOption('JOY.AUTOFIRE_DELAY', value)} />
            </div>
            <div class="flex items-center gap-2">
                <SuCheckBox label="Burst Mode" name="Burst Mode" checked={!!config['JOY.AUTOFIRE_BURSTS']} onselect={(on) => amiga.setOption('JOY.AUTOFIRE_BURSTS', on ? 1 : 0)} />
                <SuNumberInput name="Bullets per burst" text="bullets per burst" min={1} max={1000} enabled={!!config['JOY.AUTOFIRE_BURSTS']}
                               value={config['JOY.AUTOFIRE_BULLETS']} onedited={(value) => amiga.setOption('JOY.AUTOFIRE_BULLETS', value)} />
            </div>
        </SuSettingsSection>
        <SuSettingsSection header="SERIAL PORT">
            <SuComboBox label="Serial" items={serialDevices} value={config['SER.DEVICE']} onselect={(value) => amiga.setOption('SER.DEVICE', value)} />
        </SuSettingsSection>
    </div>
</SiAmConfigPage>
