<!-- The settings of the machine (see SiC64ConfigWindow.qml) -->
<script lang="ts">
    import SuSettingsWindow, { type Page } from '../../sulfur/SuSettingsWindow.svelte';
    import SiC64RomConfig from './SiC64RomConfig.svelte';
    import SiC64HardwareConfig from './SiC64HardwareConfig.svelte';
    import SiC64DevicesConfig from './SiC64DevicesConfig.svelte';
    import SiC64PerformanceConfig from './SiC64PerformanceConfig.svelte';
    import SiC64AudioConfig from './SiC64AudioConfig.svelte';
    import SiC64VideoConfig from './SiC64VideoConfig.svelte';
    import { c64 } from '../c64.svelte';
    import { actions } from '../SiC64Actions.svelte';

    const pages: Page[] = [
        { name: 'Roms', icon: 'memory', view: SiC64RomConfig },
        { name: 'Hardware', icon: 'circuitry', view: SiC64HardwareConfig },
        { name: 'Devices', icon: 'tree-structure', view: SiC64DevicesConfig },
        { name: 'Performance', icon: 'gauge', view: SiC64PerformanceConfig },
        { name: 'Audio', icon: 'music-note', view: SiC64AudioConfig },
        { name: 'Video', icon: 'monitor', view: SiC64VideoConfig }
    ];
</script>

<SuSettingsWindow title="Settings" {pages} bind:current={actions.settingsPage} onclose={() => actions.showSettings = false}
                  note={c64.keepsChanges ? 'Changes are saved when you leave the machine.' : 'Changes are lost when you leave the machine.'} />
