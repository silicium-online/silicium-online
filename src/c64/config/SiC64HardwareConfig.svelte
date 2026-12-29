<!-- See SiC64HardwareConfig.qml. The menu contains the models of SiC64SummaryConfig.qml. -->
<script lang="ts">
    import SuCheckBox from '../../sulfur/SuCheckBox.svelte';
    import SuSettingsSection from '../../sulfur/SuSettingsSection.svelte';
    import { separator } from '../../sulfur/menu';
    import SiC64Check from './SiC64Check.svelte';
    import SiC64ConfigPage from './SiC64ConfigPage.svelte';
    import SiC64Option from './SiC64Option.svelte';
    import { c64 } from '../c64.svelte';

    // The revisions of the VICII, which determine the video format
    const isPal = $derived(c64.config['VICII.REVISION'] < 3);

    // The numbers are the ones of ModelPreset. The video format stays the same.
    const models = [{ text: 'Early C64', pal: 2, ntsc: 5 }, { text: 'C64', pal: 0, ntsc: 3 }, { text: 'C64 II', pal: 1, ntsc: 4 }];
    const extraItems = $derived([...models.map(({ text, pal, ntsc }) =>
        ({ text, enabled: !c64.poweredOn, action: () => c64.setModel(isPal ? pal : ntsc) })), separator]);

    const addresses = Array.from({ length: 32 }, (_, i) => 0xD400 + 0x20 * i);
    const addressItems = addresses.map((address) => '$' + address.toString(16).toUpperCase());
</script>

<SiC64ConfigPage heading="Hardware Settings" {extraItems} options={['VICII.REVISION', 'VICII.GRAY_DOT_BUG', 'SID.REV', 'SID.ENABLE:1', 'SID.ENABLE:2', 'SID.ENABLE:3',
        'SID.ADDRESS:1', 'SID.ADDRESS:2', 'SID.ADDRESS:3', 'CIA.REVISION', 'CIA.TIMER_B_BUG', 'GLUE_LOGIC', 'POWER_GRID', 'MEM.INIT_PATTERN']}>
    <div class="grid md:grid-cols-2">
        <SuSettingsSection header="VICII">
            <SiC64Option option="VICII.REVISION" label="Revision" name="VICII revision"
                         items={['MOS 6569 R1 (PAL)', 'MOS 6569 R3 (PAL)', 'MOS 8565 (PAL)', 'MOS 6567 R56A (NTSC)', 'MOS 6567 (NTSC)', 'MOS 8562 (NTSC)']} />
            <SiC64Check option="VICII.GRAY_DOT_BUG" label="" text="Emulate gray dot bug" />
        </SuSettingsSection>
        <SuSettingsSection header="SID">
            <SiC64Option option="SID.REV" label="Revision" name="SID revision" items={['MOS 6581', 'MOS 8580']} />
            {#each [1, 2, 3] as const as nr}
                <div class="flex items-center gap-2">
                    <SuCheckBox label="SID {nr + 1}" name="SID {nr + 1}" checked={!!c64.config[`SID.ENABLE:${nr}`]}
                                onselect={(on) => c64.setOption(`SID.ENABLE:${nr}`, on ? 1 : 0)} />
                    <SiC64Option option="SID.ADDRESS:{nr}" name="SID {nr + 1} address" enabled={!!c64.config[`SID.ENABLE:${nr}`]} items={addressItems} values={addresses} />
                </div>
            {/each}
        </SuSettingsSection>
        <SuSettingsSection header="CIAs">
            <SiC64Option option="CIA.REVISION" label="Revision" name="CIA revision" items={['MOS 6526', 'MOS 8521']} />
            <SiC64Check option="CIA.TIMER_B_BUG" label="" text="Emulate timer B bug" />
        </SuSettingsSection>
        <SuSettingsSection header="LOGIC BOARD">
            <SiC64Option option="GLUE_LOGIC" label="Glue Logic" items={['Discrete', 'Custom IC']} />
        </SuSettingsSection>
        <SuSettingsSection header="POWER SUPPLY">
            <SiC64Option option="POWER_GRID" label="Frequency" items={['50Hz stable', '50Hz unstable', '60Hz stable', '60Hz unstable']} />
        </SuSettingsSection>
        <SuSettingsSection header="POWER UP">
            <SiC64Option option="MEM.INIT_PATTERN" label="RAM pattern" items={['VICE', 'CCS', 'Zeroes', 'Ones', 'Random']} />
        </SuSettingsSection>
    </div>
</SiC64ConfigPage>
