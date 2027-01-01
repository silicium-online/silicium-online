<!-- See SiAmXRayPanel.qml -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SiXRayPanel from '../../emulator/inspector/SiXRayPanel.svelte';
    import { useAmiga } from '../context';

    const { inspector } = useAmiga().amiga;
    const { xray } = $derived(inspector);
    onMount(() => inspector.watch('xray'));

    // Ordered as in XRayMode
    const modes = ['Off', 'DMA Scan', 'Layer Scan', 'Crosshairs'];
    const hints: Record<number, string> = {
        0: 'The XRay view shows what happens behind the scenes. Choose what you want to see.',
        3: 'The cross shows the position of the beam when the machine is paused.'
    };

    // The colors of both modes are shared. The number of a layer is also the number of its bit.
    const channels = ['Copper', 'Blitter', 'Disk', 'Audio', 'Sprites', 'Bitplanes', 'CPU', 'Refresh'];
    const layers = [...Array.from({ length: 8 }, (_, nr) => `Sprite ${nr}`), 'Playfield 1', 'Playfield 2'];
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
