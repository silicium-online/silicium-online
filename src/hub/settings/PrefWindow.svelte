<!-- The settings of the hub (see PrefWindow.qml) -->
<script lang="ts" module>
    // The window opens with the page that was shown last
    let current = $state(0);
</script>

<script lang="ts">
    import SuSettingsWindow, { type Page } from '../../sulfur/SuSettingsWindow.svelte';
    import GeneralPrefs from './GeneralPrefs.svelte';
    import EmulatorPrefs from './EmulatorPrefs.svelte';
    import AppearancePrefs from './AppearancePrefs.svelte';
    import DevicesPrefs from './DevicesPrefs.svelte';
    import ControlsPrefs from './ControlsPrefs.svelte';
    import { actions } from '../HubActions.svelte';

    const pages: Page[] = [
        { name: 'General', icon: 'gear', view: GeneralPrefs },
        { name: 'Emulators', icon: 'memory', view: EmulatorPrefs },
        { name: 'Appearance', icon: 'app-window', view: AppearancePrefs },
        { name: 'Devices', icon: 'joystick', view: DevicesPrefs },
        { name: 'Controls', icon: 'keyboard', view: ControlsPrefs }
    ];
</script>

<SuSettingsWindow title="Settings" {pages} bind:current onclose={() => actions.showSettings = false} note="These settings are stored in this browser." />
