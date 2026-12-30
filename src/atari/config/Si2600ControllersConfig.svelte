<!-- See Si2600ControllersConfig.qml -->
<script lang="ts">
    import SuCheckBox from '../../sulfur/SuCheckBox.svelte';
    import SuNumberInput from '../../sulfur/SuNumberInput.svelte';
    import SuSettingsSection from '../../sulfur/SuSettingsSection.svelte';
    import SuSlider from '../../sulfur/SuSlider.svelte';
    import Si2600ConfigPage from './Si2600ConfigPage.svelte';
    import Si2600Option from './Si2600Option.svelte';
    import { useAtari } from '../context';

    const { atari } = useAtari();

    const config = $derived(atari.config);

    const keys = [
        ['F1', 'Select'], ['F2', 'Reset'], ['F3', 'Color / B&W'], ['F4', 'Difficulty (left player)'], ['F5', 'Difficulty (right player)'],
        ['123 QWE ASD ZXC', 'Left keypad'], ['Number pad', 'Right keypad']
    ];
</script>

<Si2600ConfigPage heading="Controller Settings" options={['PORT.DEVICE:0', 'PORT.DEVICE:1', 'PORT.AUTO_DETECT:0', 'PORT.AUTO_DETECT:1',
        'AUTOFIRE.ENABLE', 'AUTOFIRE.BURSTS', 'AUTOFIRE.BULLETS', 'AUTOFIRE.DELAY']}>
    <div class="grid md:grid-cols-2">
        {#each [0, 1] as const as port}
            <SuSettingsSection header="CONTROL PORT {port + 1}">
                <Si2600Option option="PORT.DEVICE:{port}" label="Device" name="Control port {port + 1} device" enabled={!config[`PORT.AUTO_DETECT:${port}`]}
                              items={['None', 'Joystick', 'Paddles', 'Keypad']} />
                <SuCheckBox label="" text="Choose automatically" name="Choose device {port + 1} automatically" checked={!!config[`PORT.AUTO_DETECT:${port}`]}
                            onselect={(on) => atari.setOption(`PORT.AUTO_DETECT:${port}`, on ? 1 : 0)} />
            </SuSettingsSection>
        {/each}
        <SuSettingsSection header="JOYSTICK">
            <div class="flex items-center gap-2">
                <SuCheckBox label="Auto-fire" name="Auto-fire" checked={!!config['AUTOFIRE.ENABLE']} onselect={(on) => atari.setOption('AUTOFIRE.ENABLE', on ? 1 : 0)} />
                <SuSlider name="Auto-fire delay" class="flex-1" min={1} max={25} enabled={!!config['AUTOFIRE.ENABLE']} value={config['AUTOFIRE.DELAY']}
                          text="{config['AUTOFIRE.DELAY']} frames" onmoved={(value) => atari.setOption('AUTOFIRE.DELAY', value)} />
            </div>
            <div class="flex items-center gap-2">
                <SuCheckBox label="Burst Mode" name="Burst Mode" checked={!!config['AUTOFIRE.BURSTS']} onselect={(on) => atari.setOption('AUTOFIRE.BURSTS', on ? 1 : 0)} />
                <SuNumberInput name="Bullets per burst" text="bullets per burst" min={1} max={1000} enabled={!!config['AUTOFIRE.BURSTS']}
                               value={config['AUTOFIRE.BULLETS']} onedited={(value) => atari.setOption('AUTOFIRE.BULLETS', value)} />
            </div>
        </SuSettingsSection>
        <SuSettingsSection header="KEYS">
            <dl class="text-small text-secondary grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                {#each keys as [key, action]}<dt>{key}</dt><dd>{action}</dd>{/each}
            </dl>
        </SuSettingsSection>
    </div>
</Si2600ConfigPage>
