<!-- See GeneralPrefs.qml -->
<script lang="ts">
    import SuSettingsSection from '../../sulfur/SuSettingsSection.svelte';
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import SuCheckBox from '../../sulfur/SuCheckBox.svelte';
    import SuHelp from '../../sulfur/SuHelp.svelte';
    import PrefPage from './PrefPage.svelte';
    import { preferences } from '../../preferences.svelte';
</script>

<PrefPage heading="General Settings" group="general">
    <SuSettingsSection header="MACHINE LIBRARY">
        <SuHelp text="Controls the order in which virtual machines are listed in the sidebar.">
            <SuComboBox label="Sort by" class="flex-1" value={preferences.general.sortMode} onselect={(sortMode) => preferences.set('general', { sortMode })}
                        items={[{ text: 'Name', value: 'name' }, { text: 'Created', value: 'created' }, { text: 'Modified', value: 'modified' },
                                { text: 'Platform, Name', value: 'platform-name' }, { text: 'Platform, Created', value: 'platform-created' },
                                { text: 'Platform, Modified', value: 'platform-modified' }]} />
        </SuHelp>
        <SuHelp text="Silicium Online comes with a number of preinstalled machines. Check this option to hide them from your sidebar.">
            <div class="ml-21 flex-1">
                <SuCheckBox text="Hide preinstalled machines" checked={preferences.general.showcases === 'hide'}
                            onselect={(checked) => preferences.set('general', { showcases: checked ? 'hide' : 'show' })} />
            </div>
        </SuHelp>
    </SuSettingsSection>
</PrefPage>
