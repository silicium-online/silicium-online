<!-- The instructions the CPU has executed (see SiAmCPUTraceView.qml) -->
<script lang="ts">
    import { onMount, tick } from 'svelte';
    import SuButton from '../../sulfur/SuButton.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import { digitCount, formatNumber } from '../../emulator/inspector/numbers';
    import { useAmiga } from '../context';

    const { amiga } = useAmiga();
    const { inspector } = amiga;
    onMount(() => inspector.watch('trace'));

    let list: HTMLElement;

    // The latest instructions come last
    $effect(() => {
        void inspector.trace;
        void tick().then(() => { if (list) list.scrollTop = list.scrollHeight; });
    });
</script>

<SiPanel name="trace">
    {#snippet controls()}<SuButton onclick={() => inspector.clearTrace()}>Clear</SuButton>{/snippet}
    <div bind:this={list} role="table" aria-label="Trace" class="bg-inset border-inset-border h-full overflow-y-auto rounded-su border font-mono text-[12px] leading-4.5">
        {#each inspector.trace as { address, flags, text }, i}
            <button role="row" title="Show in the CPU (Program) Panel" class="hover:bg-primary/10 flex w-full gap-2 px-1.5 text-left whitespace-pre {i % 2 ? 'bg-primary/4' : ''}" onclick={() => inspector.goTo(address)}>
                <span role="cell" class="shrink-0" style:width="{digitCount(amiga.addressDigits)}ch">{formatNumber(address, amiga.addressDigits)}</span>
                <span role="cell" class="text-tertiary shrink-0">{flags}</span>
                <span role="cell" class="truncate">{text}</span>
            </button>
        {/each}
    </div>
</SiPanel>
