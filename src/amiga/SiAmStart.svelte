<!-- Shown while the machine is switched off -->
<script lang="ts">
    import SuButton from '../sulfur/SuButton.svelte';
    import SuSymbol from '../sulfur/SuSymbol.svelte';
    import { amiga } from './amiga.svelte';
    import { actions } from './SiAmActions.svelte';
    import drop35 from '../assets/drop-35.png';
</script>

<div class="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black p-4 text-center text-white">
    <button class="flex w-80 max-w-full flex-col items-center rounded-lg border-2 border-dashed border-white/30 px-6 py-8 hover:border-white/60"
            onclick={() => actions.chooseDisk(0)}>
        <img src={drop35} alt="" class="size-20 opacity-80 invert">
        <span class="text-huge mt-4">Drop a disk here</span>
        <span class="mt-1 text-white/60">or click to choose an ADF file</span>
    </button>
    <SuButton id="start" enabled={amiga.loaded && !actions.loading} onclick={() => actions.runBatman()}>
        <span class="text-primary flex items-center gap-1"><SuSymbol symbol="play-circle" />{actions.loading ? 'Loading...' : 'Run the demo Batman Rises'}</span>
    </SuButton>
    <p class="text-small max-w-80 text-white/50">Your disk stays on this computer. The virtual Amiga uses the free AROS ROM, so not all programs work.</p>
</div>
