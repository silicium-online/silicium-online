<!-- The settings of the machine (see SiAmConfigWindow.qml) -->
<script lang="ts" module>
    // The window opens with the page that was shown last
    let current = $state(0);
</script>

<script lang="ts">
    import SuSettingsWindow, { type Page } from '../../sulfur/SuSettingsWindow.svelte';
    import SiAmRomConfig from './SiAmRomConfig.svelte';
    import SiAmHardwareConfig from './SiAmHardwareConfig.svelte';
    import SiAmMemoryConfig from './SiAmMemoryConfig.svelte';
    import SiAmDevicesConfig from './SiAmDevicesConfig.svelte';
    import SiAmPerformanceConfig from './SiAmPerformanceConfig.svelte';
    import SiAmCompatibilityConfig from './SiAmCompatibilityConfig.svelte';
    import SiAmAudioConfig from './SiAmAudioConfig.svelte';
    import SiAmVideoConfig from './SiAmVideoConfig.svelte';
    import { amiga } from '../amiga.svelte';
    import { actions } from '../SiAmActions.svelte';

    const pages: Page[] = [
        { name: 'Roms', icon: 'memory', view: SiAmRomConfig },
        { name: 'Hardware', icon: 'circuitry', view: SiAmHardwareConfig },
        { name: 'Memory', icon: 'stack', view: SiAmMemoryConfig },
        { name: 'Devices', icon: 'tree-structure', view: SiAmDevicesConfig },
        { name: 'Performance', icon: 'gauge', view: SiAmPerformanceConfig },
        { name: 'Compatibility', icon: 'sliders-horizontal', view: SiAmCompatibilityConfig },
        { name: 'Audio', icon: 'music-note', view: SiAmAudioConfig },
        { name: 'Video', icon: 'monitor', view: SiAmVideoConfig }
    ];
</script>

<SuSettingsWindow title="Settings" {pages} bind:current onclose={() => actions.showSettings = false}
                  note={amiga.keepsChanges ? 'Changes are saved when you leave the machine.' : 'Changes are lost when you leave the machine.'} />
