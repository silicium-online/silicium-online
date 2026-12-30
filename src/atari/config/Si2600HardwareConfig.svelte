<!-- See Si2600HardwareConfig.qml -->
<script lang="ts">
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import SuSettingsSection from '../../sulfur/SuSettingsSection.svelte';
    import Si2600Check from './Si2600Check.svelte';
    import Si2600ConfigPage from './Si2600ConfigPage.svelte';
    import Si2600Option from './Si2600Option.svelte';
    import { useAtari } from '../context';

    const { atari } = useAtari();

    // Changes together with the settings
    const palette = $derived(atari.config && atari.palette);
</script>

<Si2600ConfigPage heading="Hardware Settings" options={['TIA.REVISION', 'TIA.AUTO_DETECT', 'MEM.INIT_PATTERN']}>
    <div class="grid md:grid-cols-2">
        <div class="min-w-0">
            <SuSettingsSection header="TIA">
                <Si2600Option option="TIA.REVISION" label="Revision" name="TIA revision" enabled={!atari.config['TIA.AUTO_DETECT']}
                              items={['NTSC', 'PAL', 'SECAM', 'NTSC colors, 50 Hz', 'PAL colors, 60 Hz', 'SECAM colors, 60 Hz']} />
                <Si2600Check option="TIA.AUTO_DETECT" label="" text="Auto-detect" />
            </SuSettingsSection>
            <SuSettingsSection header="PIA">
                <!-- There is only one model -->
                <SuComboBox label="Revision" name="PIA revision" class="flex-1" value={0} items={[{ text: 'MOS 6532', value: 0 }]} onselect={() => { }} />
            </SuSettingsSection>
            <SuSettingsSection header="RAM">
                <Si2600Option option="MEM.INIT_PATTERN" label="Power up" items={['Zeroes', 'Ones', 'Random']} />
            </SuSettingsSection>
        </div>
        <SuSettingsSection header="COLOR PALETTE">
            <!-- 16 rows (hues) of 8 columns (luminances) -->
            <div class="grid grid-cols-8" role="img" aria-label="Color palette">
                {#each palette as color}<span class="h-4" style:background={color}></span>{/each}
            </div>
        </SuSettingsSection>
    </div>
</Si2600ConfigPage>
