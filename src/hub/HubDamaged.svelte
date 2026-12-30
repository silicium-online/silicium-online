<!-- Shown in place of the preview if the description of a machine can't be read -->
<script lang="ts">
    import SuButton from '../sulfur/SuButton.svelte';
    import SuSymbol from '../sulfur/SuSymbol.svelte';
    import type { Machine } from './library.svelte';
    import { actions } from './HubActions.svelte';

    let { machine }: { machine: Machine } = $props();
</script>

<div class="absolute inset-0 overflow-y-auto bg-black/60 text-white">
    <div class="flex min-h-full flex-col items-center justify-center gap-3 p-6 text-center">
        <SuSymbol symbol="warning" size={64} />
        <h1 class="text-huge max-w-full font-bold wrap-anywhere">{machine.manifest.name}</h1>
        <p class="text-large max-w-120">This machine is damaged and can't be started. {machine.damage}</p>
        <p class="text-large max-w-120 text-white/80">Export it to save its disks and snapshots on your computer.</p>
        <div class="text-primary mt-3 flex flex-wrap justify-center gap-3">
            <SuButton onclick={() => actions.export(machine)}>Export...</SuButton>
            <SuButton onclick={() => actions.deleting = machine}>Delete...</SuButton>
        </div>
    </div>
</div>
