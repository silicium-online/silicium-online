<!-- The inspector of the C64 (see SiC64InspectorWindow.qml). The emulator only collects data while it is open. -->
<script lang="ts">
    import { onMount, untrack } from 'svelte';
    import SiInspector from '../../emulator/inspector/SiInspector.svelte';
    import { preferences } from '../../preferences.svelte';
    import { useC64 } from '../context';
    import SiC64CPUPanel from './SiC64CPUPanel.svelte';

    const { c64, actions } = useC64();

    onMount(() => {
        c64.openInspector();
        return () => c64.inspector.close();
    });

    // The core formats the numbers in the tables
    $effect(() => {
        void preferences.inspector.format;
        untrack(() => c64.inspector.refresh());
    });
</script>

<SiInspector emulator={c64} title="CPU" onclose={() => actions.showInspector = false} onfocus={() => c64.releaseKeys()}>
    <SiC64CPUPanel />
</SiInspector>
