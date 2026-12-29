<!-- The screen of the C64 -->
<script lang="ts">
    import SiCanvas from '../emulator/SiCanvas.svelte';
    import type { Machine } from '../hub/library.svelte';
    import { c64 } from './c64.svelte';

    let { machine }: { machine?: Machine } = $props();
</script>

<SiCanvas mouseCaptured={c64.mouseCaptured}
          onopen={(canvas) => c64.open(canvas, machine)}
          onclose={() => c64.close()}
          onresize={(w, h) => c64.resize(w, h)}
          oncapture={() => c64.captureMouse()}
          oncapturechange={(captured) => c64.mouseCaptured = captured}
          onmousebutton={(button, down) => c64.mouseButton(button, down)}
          onmousemove={(dx, dy) => c64.moveMouse(dx, dy)} />
