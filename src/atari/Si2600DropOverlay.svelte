<!-- Offers the drop zone of the Atari 2600 (see Si2600DropOverlay.qml) -->
<script lang="ts">
    import SiDropOverlay from '../emulator/SiDropOverlay.svelte';
    import { actions } from './Si2600Actions.svelte';
    import dropCrt from '../assets/drop-crt.png';
</script>

<SiDropOverlay zones={[{ id: 'cartridge', text: 'Cartridge', image: dropCrt }]} enabled={!actions.showSettings} ondropped={(files) => actions.insertFiles(files)} />
