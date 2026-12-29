<!-- Offers a drop zone for each drive -->
<script lang="ts">
    import SiDropOverlay from '../emulator/SiDropOverlay.svelte';
    import { amiga } from './amiga.svelte';
    import { actions } from './SiAmActions.svelte';
    import image from '../assets/drop-35.png';

    const zones = $derived(amiga.drives.flatMap((drive, nr) => drive.connected ? [{ id: `${nr}`, text: `Df${nr}`, image }] : []));
</script>

<!-- The settings window only accepts ROMs. A file that misses the zones goes to the first drive. -->
<SiDropOverlay {zones} enabled={!actions.showSettings} ondropped={(files, zone) => actions.insertFiles(Number(zone ?? 0), files)} />
