<!-- See GeneralPrefs.qml -->
<script lang="ts">
    import SuSettingsSection from '../../sulfur/SuSettingsSection.svelte';
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import SuCheckBox from '../../sulfur/SuCheckBox.svelte';
    import SuNumberInput from '../../sulfur/SuNumberInput.svelte';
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
    <SuSettingsSection header="SNAPSHOT LIBRARY">
        <SuHelp text="The number of snapshots that are kept for each machine. If there are more, the oldest one is deleted. Snapshots are stored by the browser, inside of the machine.">
            <div class="flex-1">
                <SuNumberInput label="Capacity:" name="Capacity" text="snapshots" min={1} max={999} value={preferences.general.maxSnapshots}
                               onedited={(maxSnapshots) => preferences.set('general', { maxSnapshots })} />
            </div>
        </SuHelp>
        <SuHelp text="Deletes the oldest snapshot automatically when the capacity is exceeded. If unchecked, you are asked before.">
            <div class="ml-21 flex-1">
                <SuCheckBox text="Auto-delete oldest snapshot" checked={preferences.general.fullStorage === 'delete'}
                            onselect={(checked) => preferences.set('general', { fullStorage: checked ? 'delete' : 'ask' })} />
            </div>
        </SuHelp>
    </SuSettingsSection>
    <SuSettingsSection header="HIBERNATION">
        <SuHelp text="Takes a snapshot when you leave a running machine, so that you can continue there even if the browser tab has been closed. If the capacity is exceeded, the oldest snapshot is deleted without asking. Modified disks and settings are always saved. Closing the browser tab doesn't save anything.">
            <div class="ml-21 flex-1">
                <SuCheckBox text="Save snapshot" checked={preferences.general.hibernation === 'snapshot'}
                            onselect={(checked) => preferences.set('general', { hibernation: checked ? 'snapshot' : 'none' })} />
            </div>
        </SuHelp>
    </SuSettingsSection>
</PrefPage>
