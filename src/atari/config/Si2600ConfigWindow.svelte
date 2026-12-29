<!-- The settings of the machine (see Si2600ConfigWindow.qml). The Cartridge menu replaces the page for ROMs. -->
<script lang="ts">
    import SuSettingsWindow, { type Page } from '../../sulfur/SuSettingsWindow.svelte';
    import Si2600HardwareConfig from './Si2600HardwareConfig.svelte';
    import Si2600ControllersConfig from './Si2600ControllersConfig.svelte';
    import Si2600PerformanceConfig from './Si2600PerformanceConfig.svelte';
    import Si2600AudioConfig from './Si2600AudioConfig.svelte';
    import Si2600VideoConfig from './Si2600VideoConfig.svelte';
    import { atari } from '../atari.svelte';
    import { actions } from '../Si2600Actions.svelte';

    const pages: Page[] = [
        { name: 'Hardware', icon: 'circuitry', view: Si2600HardwareConfig },
        { name: 'Controllers', icon: 'joystick', view: Si2600ControllersConfig },
        { name: 'Performance', icon: 'gauge', view: Si2600PerformanceConfig },
        { name: 'Audio', icon: 'music-note', view: Si2600AudioConfig },
        { name: 'Video', icon: 'monitor', view: Si2600VideoConfig }
    ];
</script>

<SuSettingsWindow title="Settings" {pages} bind:current={actions.settingsPage} onclose={() => actions.showSettings = false}
                  note={atari.keepsChanges ? 'Changes are saved when you leave the machine.' : 'Changes are lost when you leave the machine.'} />
