<!-- See AppearancePrefs.qml -->
<script lang="ts">
    import SuSettingsSection from '../../sulfur/SuSettingsSection.svelte';
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import SuHelp from '../../sulfur/SuHelp.svelte';
    import PrefPage from './PrefPage.svelte';
    import { preferences } from '../../preferences.svelte';

    const values = $derived(preferences.appearance);
</script>

<PrefPage heading="Appearance Settings" group="appearance">
    <div class="grid md:grid-cols-2">
        <SuSettingsSection header="THEMES">
            <SuComboBox label="Color theme" value={values.colorTheme} onselect={(colorTheme) => preferences.set('appearance', { colorTheme })}
                        items={[{ text: 'Default', value: 'default' }, { text: 'Solaris', value: 'solaris' }]} />
            <SuComboBox label="Appearance" value={values.colorScheme} onselect={(colorScheme) => preferences.set('appearance', { colorScheme })}
                        items={[{ text: 'System', value: 'system' }, { text: 'Light', value: 'light' }, { text: 'Dark', value: 'dark' }]} />
            <SuComboBox label="Main font" value={values.font} onselect={(font) => preferences.set('appearance', { font })}
                        items={[{ text: 'System Default', value: 'system' }, { text: 'Classic', value: 'classic' }, { text: 'Futuristic', value: 'futuristic' }]} />
        </SuSettingsSection>
        <SuSettingsSection header="CHROME">
            <SuHelp text={'"Standard" shows the menu bar and the toolbar together at all times. "Compact" shows only one row at a time and lets you switch between them with a button embedded in the row, saving vertical space.'}>
                <SuComboBox label="Controls" class="flex-1" value={values.controls} onselect={(controls) => preferences.set('appearance', { controls })}
                            items={[{ text: 'Standard', value: 'standard' }, { text: 'Compact', value: 'compact' }]} />
            </SuHelp>
            <SuHelp text={'The look of the toolbar in the hub and in the emulators. "Small icons" shows flat icons. "Large buttons" shows each icon on a button with a frame.'}>
                <SuComboBox label="Toolbar" class="flex-1" value={values.toolbar} onselect={(toolbar) => preferences.set('appearance', { toolbar })}
                            items={[{ text: 'Small icons', value: 'small' }, { text: 'Large buttons', value: 'large' }]} />
            </SuHelp>
        </SuSettingsSection>
        <SuSettingsSection header="EMULATOR WINDOW">
            <SuHelp text={'Controls how the emulated screen fills the window. "Stretch" fills it completely, distorting the picture if needed. "Letterbox" preserves the aspect ratio and adds bars around the picture. "Crop" fills the window completely and clips whatever doesn\'t fit.'}>
                <SuComboBox label="Resizing" class="flex-1" value={values.resizing} onselect={(resizing) => preferences.set('appearance', { resizing })}
                            items={[{ text: 'Stretch', value: 'stretch' }, { text: 'Letterbox', value: 'letterbox' }, { text: 'Crop', value: 'crop' }]} />
            </SuHelp>
            <SuHelp text="Controls when the status bar at the bottom of the emulator is shown: never, only while in a regular window, or in full screen mode, too.">
                <SuComboBox label="Status bar" class="flex-1" value={values.statusBar} onselect={(statusBar) => preferences.set('appearance', { statusBar })}
                            items={[{ text: 'None', value: 'never' }, { text: 'Windows', value: 'windows' }, { text: 'Windows + Fullscreen', value: 'always' }]} />
            </SuHelp>
        </SuSettingsSection>
    </div>
</PrefPage>
