<!-- The disassembled program. The registers have a panel of their own, unlike in Si2600CPUPanel.qml. -->
<script lang="ts">
    import { onMount, tick } from 'svelte';
    import SuSymbol from '../../sulfur/SuSymbol.svelte';
    import SiNumberField from '../../emulator/inspector/SiNumberField.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import { useAtari } from '../context';

    const { inspector } = useAtari().atari;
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
        <SiNumberField name="Go to Address" placeholder="Go to..." class="w-18" onselect={(address) => inspector.goTo(address)} />
    {/snippet}
    <div bind:this={list} role="table" aria-label="Program" class="bg-inset border-inset-border relative h-full min-h-50 overflow-y-auto rounded-su border font-mono text-[12px] leading-4.5">
        {#each inspector.code as { address, breakpoint, cells }, i}
            {const isCurrent = $derived(address === cpu.pc0)}
            <div role="row" tabindex="-1" data-address={address} aria-current={isCurrent} ondblclick={() => inspector.toggleBreakpoint(address)}
                 class="flex items-center whitespace-pre {isCurrent ? 'bg-accent text-accent-text' : i % 2 ? 'bg-primary/4' : ''}">
                <button aria-label={markers[breakpoint]} title={markers[breakpoint]} class="group flex h-4.5 w-6 shrink-0 items-center justify-center"
                        onclick={() => inspector.cycleBreakpoint(address)} ondblclick={(e) => e.stopPropagation()}>
                    {#if breakpoint || !isCurrent}
                        <span class="size-2.5 rounded-full {breakpoint === 1 ? isCurrent ? 'bg-accent-text' : 'bg-accent' : breakpoint ? isCurrent ? 'bg-accent-text/50' : 'bg-disabled' : 'group-hover:bg-primary/15'}"></span>
                    {:else}
                        <SuSymbol symbol="caret-right" size={14} />
                    {/if}
                </button>
                <span role="cell" class="w-14 shrink-0">{cells[0]}</span>
                <span role="cell" class="w-26 shrink-0 {isCurrent ? '' : 'text-tertiary'}">{cells[1]}</span>
                <span role="cell" class="truncate">{cells[2]}</span>
            </div>
        {/each}
    </div>
</SiPanel>
