<!-- See ControlsPrefs.qml -->
<script lang="ts">
    import SuSettingsSection from '../../sulfur/SuSettingsSection.svelte';
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import SuHelp from '../../sulfur/SuHelp.svelte';
    import PrefPage from './PrefPage.svelte';
    import { preferences } from '../../preferences.svelte';

    const values = $derived(preferences.controls);
</script>

<PrefPage heading="Controls Settings" group="controls" names={['c64KeyMap']}>
    <div class="grid md:grid-cols-2">
        <SuSettingsSection header="C64 KEYBOARD">
            <SuHelp text={'"Symbolic" types the character that is printed on your key. "Positional" presses the key at the same place of the C64 keyboard, which helps with some games. Left Alt is the Commodore key then, Tab is Control, and Esc is Run/Stop.'}>
                <SuComboBox label="Key mapping" class="flex-1" value={values.c64KeyMap} onselect={(c64KeyMap) => preferences.set('controls', { c64KeyMap })}
                            items={[{ text: 'Symbolic', value: 'symbolic' }, { text: 'Positional', value: 'positional' }]} />
            </SuHelp>
        </SuSettingsSection>
    </div>
</PrefPage>
