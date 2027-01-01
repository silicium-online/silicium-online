<!-- See SiC64XRayPanel.qml -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SiXRayPanel from '../../emulator/inspector/SiXRayPanel.svelte';
    import { useC64 } from '../context';

    const { inspector } = useC64().c64;
    const { xray } = $derived(inspector);
    onMount(() => inspector.watch('xray'));

    // Ordered as in XRayMode
    const modes = ['Off', 'DMA Scan', 'Layer Scan', 'Spectrum', 'Crosshairs'];
    const hints: Record<number, string> = {
        0: 'The XRay view shows what happens behind the scenes. Choose what you want to see.',
        3: 'Each bar shows the accesses to one KB of memory. Reads grow upwards, writes grow downwards.',
        4: 'The cross shows the position of the beam when the machine is paused.'
    };

    // The colors of both modes are shared. The layers also have a bit.
    const channels = ['Refresh', 'Idle Reads', 'Characters', 'Graphics', 'Sprite Pointers', 'Sprite Data'];
    const layers = [
        ...Array.from({ length: 8 }, (_, nr) => ({ name: `Sprite ${nr}`, bit: 1 << nr })),
        { name: 'Border', bit: 0x800 }, { name: 'Foreground', bit: 0x400 }, { name: 'Background', bit: 0x200 }
    ];
    const rows = $derived(
        xray.mode === 1 ? channels.map((name, i) => ({ name, color: xray.colors[i], checked: xray.channels[i] })) :
        xray.mode === 2 ? layers.map(({ name, bit }, i) => ({ name, color: xray.colors[i], checked: !!(xray.layers & bit) })) : []);

    function onselect(row: number, checked: boolean) {
        if (xray.mode === 1) inspector.setXrayChannel(row, checked); else inspector.setXray({ layers: xray.layers ^ layers[row].bit });
    }
</script>

<SiXRayPanel settings={xray} {modes} hint={hints[xray.mode]} {rows} zoomedOut={inspector.zoomedOut} image={() => inspector.xrayImage()}
             onchange={(values) => inspector.setXray(values)} {onselect} oncolor={(row, color) => inspector.setXrayColor(row, color)}
             onzoom={(zoomedOut) => inspector.zoomedOut = zoomedOut} />
