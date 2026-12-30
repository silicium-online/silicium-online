<!-- Offers the drop zone of the Atari 2600 (see Si2600DropOverlay.qml) -->
<script lang="ts">
    import SiDropOverlay from '../emulator/SiDropOverlay.svelte';
    import { useAtari } from './context';
    import dropCrt from '../assets/drop-crt.png';

    const { actions } = useAtari();
</script>

<SiDropOverlay zones={[{ id: 'cartridge', text: 'Cartridge', image: dropCrt }]} enabled={!actions.showSettings} ondropped={(files) => actions.insertFiles(files)} />
