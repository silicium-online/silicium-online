<!-- Offers the drop zones of the C64 (see SiC64DropOverlay.qml) -->
<script lang="ts">
    import SiDropOverlay from '../emulator/SiDropOverlay.svelte';
    import { c64, type Target } from './c64.svelte';
    import { actions } from './SiC64Actions.svelte';
    import drop525 from '../assets/drop-525.png';
    import dropMem from '../assets/drop-mem.png';
    import dropCrt from '../assets/drop-crt.png';
    import dropTape from '../assets/drop-tape.png';

    // The type of the file is unknown until it has been dropped
    const zones = $derived([
        ...c64.drives.flatMap((drive, i) => drive.connected ? [{ id: `drive${8 + i}`, text: `Drive ${8 + i}`, image: drop525 }] : []),
        { id: 'memory', text: 'Memory', image: dropMem },
        { id: 'expansion', text: 'Expansion', image: dropCrt },
        ...c64.tape.connected ? [{ id: 'datasette', text: 'Datasette', image: dropTape }] : []
    ]);
</script>

<SiDropOverlay {zones} enabled={!actions.showSettings} ondropped={(files, zone) => actions.insertFiles(files, zone as Target | undefined)} />
