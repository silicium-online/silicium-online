<!-- The disassembled program. The registers have a panel of their own, unlike in SiAmCPUPanel.qml. -->
<script lang="ts">
    import { onMount, tick } from 'svelte';
    import SuSymbol from '../../sulfur/SuSymbol.svelte';
    import SiNumberField from '../../emulator/inspector/SiNumberField.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import { digitCount, formatNumber } from '../../emulator/inspector/numbers';
    import { useAmiga } from '../context';

    const { amiga } = useAmiga();
    const { inspector } = amiga;
    const { cpu } = $derived(inspector);

    onMount(() => inspector.watch('cpu'));

    let list: HTMLElement;

    // Scrolls as little as possible, so the lines don't jump while stepping through a program
    $effect(() => {
        const { address, atTop } = inspector.target;
        void tick().then(() => {
            const row = list?.querySelector<HTMLElement>(`[data-address="${address}"]`);
            if (!row) return;
            const top = row.offsetTop, bottom = top + row.offsetHeight;
            if (atTop || top < list.scrollTop) list.scrollTop = top;
            else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
        });
    });

    const markers = ['Set Breakpoint', 'Disable Breakpoint', 'Enable Breakpoint'];
</script>

<SiPanel name="cpu">
    {#snippet controls()}
        <SiNumberField name="Go to Address" placeholder="Go to..." digits={amiga.addressDigits} class="w-22" onselect={(address) => inspector.goTo(address)} />
    {/snippet}
    <div bind:this={list} role="table" aria-label="Program" class="bg-inset border-inset-border relative h-full min-h-50 overflow-y-auto rounded-su border font-mono text-[12px] leading-4.5">
        {#each inspector.code as { address, breakpoint, words, text }, i}
            {const isCurrent = $derived(address === cpu.pc0)}
            <div role="row" tabindex="-1" data-address={address} aria-current={isCurrent} ondblclick={() => inspector.toggleBreakpoint(address)}
                 class="flex items-center gap-2 pr-1 whitespace-pre {isCurrent ? 'bg-accent text-accent-text' : i % 2 ? 'bg-primary/4' : ''}">
                <button aria-label={markers[breakpoint]} title={markers[breakpoint]} class="group -mr-2 flex h-4.5 w-6 shrink-0 items-center justify-center"
                        onclick={() => inspector.cycleBreakpoint(address)} ondblclick={(e) => e.stopPropagation()}>
                    {#if breakpoint || !isCurrent}
                        <span class="size-2.5 rounded-full {breakpoint === 1 ? isCurrent ? 'bg-accent-text' : 'bg-accent' : breakpoint ? isCurrent ? 'bg-accent-text/50' : 'bg-disabled' : 'group-hover:bg-primary/15'}"></span>
                    {:else}
                        <SuSymbol symbol="caret-right" size={14} />
                    {/if}
                </button>
                <span role="cell" class="shrink-0" style:width="{digitCount(amiga.addressDigits)}ch">{formatNumber(address, amiga.addressDigits)}</span>
                <span role="cell" title={words} class="shrink-0 truncate uppercase {isCurrent ? '' : 'text-tertiary'}" style:width="{3 * digitCount(4) + 2}ch">{words}</span>
                <span role="cell" title={text} class="truncate">{text}</span>
            </div>
        {/each}
    </div>
</SiPanel>
