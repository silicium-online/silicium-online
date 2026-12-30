<!-- The screen of the Amiga -->
<script lang="ts">
    import SiCanvas from '../emulator/SiCanvas.svelte';
    import type { Machine } from '../hub/library.svelte';
    import type { Snapshot } from '../hub/rvm';
    import { useAmiga } from './context';

    const { amiga } = useAmiga();

    let { machine, snapshot }: { machine?: Machine, snapshot?: Snapshot } = $props();
</script>

<SiCanvas mouseCaptured={amiga.mouseCaptured} touchable={amiga.poweredOn && amiga.ports.includes('mouse')}
          onopen={(canvas) => amiga.open(canvas, machine, snapshot)}
          onclose={() => amiga.close()}
          onresize={(w, h) => amiga.resize(w, h)}
          oncapture={() => amiga.captureMouse()}
          oncapturechange={(captured) => amiga.mouseCaptured = captured}
          onmousebutton={(button, down) => amiga.mouseButton(button, down)}
          onmousemove={(dx, dy) => amiga.moveMouse(dx, dy)} />
