<!-- The screen of the C64 -->
<script lang="ts">
    import SiCanvas from '../emulator/SiCanvas.svelte';
    import type { Machine } from '../hub/library.svelte';
    import type { Snapshot } from '../hub/rvm';
    import { useC64 } from './context';

    const { c64 } = useC64();

    let { machine, snapshot }: { machine?: Machine, snapshot?: Snapshot } = $props();
</script>

<SiCanvas mouseCaptured={c64.mouseCaptured} touchable={c64.poweredOn && c64.ports.includes('mouse')}
          onopen={(canvas) => c64.open(canvas, machine, snapshot)}
          onclose={() => c64.close()}
          onresize={(w, h) => c64.resize(w, h)}
          oncapture={() => c64.captureMouse()}
          oncapturechange={(captured) => c64.mouseCaptured = captured}
          onmousebutton={(button, down) => c64.mouseButton(button, down)}
          onmousemove={(dx, dy) => c64.moveMouse(dx, dy)} />
