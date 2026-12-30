<!-- The screen of the Atari 2600 -->
<script lang="ts">
    import SiCanvas from '../emulator/SiCanvas.svelte';
    import type { Machine } from '../hub/library.svelte';
    import type { Snapshot } from '../hub/rvm';
    import { useAtari } from './context';

    const { atari } = useAtari();

    let { machine, snapshot }: { machine?: Machine, snapshot?: Snapshot } = $props();
</script>

<SiCanvas mouseCaptured={atari.mouseCaptured}
          onopen={(canvas) => atari.open(canvas, machine, snapshot)}
          onclose={() => atari.close()}
          onresize={(w, h) => atari.resize(w, h)}
          oncapture={() => atari.captureMouse()}
          oncapturechange={(captured) => atari.mouseCaptured = captured}
          onmousebutton={(button, down) => atari.mouseButton(button, down)}
          onmousemove={(dx, dy) => atari.moveMouse(dx, dy)} />
