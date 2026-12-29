<!-- Switches the machine off, because some settings can't be changed while it is running (ConfigLock) -->
<script lang="ts">
    import SuSymbol from '../sulfur/SuSymbol.svelte';

    let { locked, on = locked, onclick }: { locked: boolean, on?: boolean, onclick: () => void } = $props();
</script>

<div class="flex items-center gap-2">
    {#if locked}
        <div class="text-small text-right leading-tight max-sm:hidden">
            <div class="font-bold">Some options are locked.</div>
            <div>Click to power down and unlock.</div>
        </div>
    {/if}
    <button aria-label={on ? 'Power Off' : 'Power On'} title={on ? 'Power Off' : 'Power On'} class="text-accent flex" {onclick}><SuSymbol symbol="power" size={28} /></button>
</div>
