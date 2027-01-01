<!-- See Si2600XRayPanel.qml -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SiXRayPanel from '../../emulator/inspector/SiXRayPanel.svelte';
    import { useAtari } from '../context';

    const { inspector } = useAtari().atari;
    const { xray } = $derived(inspector);
    onMount(() => inspector.watch('xray'));

    // Ordered as in XRayMode
    const modes = ['Off', 'Signals', 'Layers', 'Crosshairs'];
    const hints: Record<number, string> = {
        0: 'The XRay view shows what happens behind the scenes. Choose what you want to see.',
        3: 'The cross shows the position of the beam when the machine is paused.'
    };

    // The colors of both modes are shared. The number of a layer is also the number of its bit.
    const channels = ['Playfield', 'Players', 'Missiles, Ball', 'Colors', 'Motion', 'Sound', 'CPU Waits', 'HMOVE', 'Blanking'];
    const layers = ['Playfield', 'Ball', 'Missile 0', 'Missile 1', 'Player 0', 'Player 1', 'Background'];
    const rows = $derived(
        xray.mode === 1 ? channels.map((name, i) => ({ name, color: xray.colors[i], checked: xray.channels[i] })) :
        xray.mode === 2 ? layers.map((name, i) => ({ name, color: xray.colors[i], checked: !!(xray.layers & 1 << i) })) : []);

    function onselect(row: number, checked: boolean) {
        if (xray.mode === 1) inspector.setXrayChannel(row, checked); else inspector.setXray({ layers: xray.layers ^ 1 << row });
    }
</script>

<SiXRayPanel settings={xray} {modes} hint={hints[xray.mode]} {rows} zoomedOut={inspector.zoomedOut} image={() => inspector.xrayImage()}
             onchange={(values) => inspector.setXray(values)} {onselect} oncolor={(row, color) => inspector.setXrayColor(row, color)}
             onzoom={(zoomedOut) => inspector.zoomedOut = zoomedOut} />
