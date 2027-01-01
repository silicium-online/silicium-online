<!-- See SiC64CPUPanel.qml -->
<script lang="ts">
    import { tick } from 'svelte';
    import SuButton from '../../sulfur/SuButton.svelte';
    import SuSegmentedControl from '../../sulfur/SuSegmentedControl.svelte';
    import SuSymbol from '../../sulfur/SuSymbol.svelte';
    import SiBox from '../../emulator/inspector/SiBox.svelte';
    import SiGuardList from '../../emulator/inspector/SiGuardList.svelte';
    import SiNumberField from '../../emulator/inspector/SiNumberField.svelte';
    import { formatNumber } from '../../emulator/inspector/numbers';
    import { useC64 } from '../context';

    const { c64 } = useC64();
    const { inspector } = c64;
    const { cpu } = $derived(inspector);

    let page = $state(0);
    let codeList = $state<HTMLElement>();
    let traceList = $state<HTMLElement>();

    // Scrolls as little as possible, so the lines don't jump while stepping through a program
    $effect(() => {
        const { address, atTop } = inspector.target;
        const list = codeList;
        if (list) void tick().then(() => {
            const row = list.querySelector<HTMLElement>(`[data-address="${address}"]`);
            if (!row) return;
            const top = row.offsetTop, bottom = top + row.offsetHeight;
            if (atTop || top < list.scrollTop) list.scrollTop = top;
            else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
        });
    });

    // The latest instructions come last
    $effect(() => {
        void inspector.trace;
        const list = traceList;
        if (list) void tick().then(() => list.scrollTop = list.scrollHeight);
    });

    const registers = $derived([['A', cpu.a], ['X', cpu.x], ['Y', cpu.y], ['SP', cpu.sp], ['PP', cpu.port], ['↔', cpu.direction]] as const);
    const flags = $derived(([['N', 0x80], ['V', 0x40], ['B', 0x10], ['D', 0x08], ['I', 0x04], ['Z', 0x02], ['C', 0x01]] as const).map(([name, mask]) => [name, !!(cpu.flags & mask)] as const));

    // The sources of interrupts (see INTSRC_CIA and the others in CPUTypes.h)
    const lines = $derived([
        { name: 'IRQ', on: cpu.irq !== 0, sources: [['CIA 1', cpu.irq & 1], ['VICII', cpu.irq & 2], ['EPort', cpu.irq & 16]] as const },
        { name: 'NMI', on: cpu.nmi !== 0, sources: [['CIA 2', cpu.nmi & 1], ['Keyboard', cpu.nmi & 32], ['EPort', cpu.nmi & 16]] as const }
    ]);

    const markers = ['Set Breakpoint', 'Disable Breakpoint', 'Enable Breakpoint'];
</script>

{#snippet led(name: string, on: boolean, isSmall = false)}
    <span class="flex items-center gap-1 whitespace-nowrap {isSmall ? 'text-small' : ''}" role="img" aria-label="{name}: {on ? 'on' : 'off'}">
        <span class="{isSmall ? 'size-2.5' : 'size-3'} shrink-0 rounded-[3px] border {on ? 'bg-accent border-accent' : 'bg-inset border-inset-border'}"></span>{name}
    </span>
{/snippet}

{#snippet number(name: string, value: number, digits: number)}
    <span class="flex items-center gap-1">
        <span class="w-6 shrink-0">{name}:</span>
        <output aria-label={name} class="bg-inset border-inset-border rounded-su border px-1 text-center font-mono text-[12px] {digits === 4 ? 'w-13' : 'w-9'}">{formatNumber(value, digits)}</output>
    </span>
{/snippet}

{#snippet pages()}<SuSegmentedControl items={['Program', 'Debug']} current={page} onselect={(nr) => page = nr} />{/snippet}

<!-- In a narrow inspector, everything is stacked -->
<div class="flex h-full flex-col gap-2 @min-[620px]:min-h-52 @min-[620px]:flex-row">
    <div class="order-2 flex min-h-88 min-w-0 flex-1 flex-col gap-2 @min-[620px]:order-1 @min-[620px]:min-h-0 @min-[800px]:flex-row">
        {#if page === 0}
            <SiBox title="Program" tabs={pages} class="min-h-50 flex-4 @min-[620px]:min-h-0">
                {#snippet controls()}
                    <SiNumberField name="Go to Address" placeholder="Go to..." class="w-18" onselect={(address) => inspector.goTo(address)} />
                {/snippet}
                <div bind:this={codeList} role="table" aria-label="Program" class="bg-inset border-inset-border relative min-h-0 flex-1 overflow-y-auto rounded-su border font-mono text-[12px] leading-4.5">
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
                            <span role="cell" class="w-12 shrink-0">{cells[0]}</span>
                            <span role="cell" class="w-20 shrink-0 {isCurrent ? '' : 'text-tertiary'}">{cells[1]}</span>
                            <span role="cell" class="truncate">{cells[2]}</span>
                        </div>
                    {/each}
                </div>
            </SiBox>
            <SiBox title="Trace" class="min-h-36 flex-3 @min-[620px]:min-h-0">
                {#snippet controls()}<SuButton onclick={() => inspector.clearTrace()}>Clear</SuButton>{/snippet}
                <div bind:this={traceList} role="table" aria-label="Trace" class="bg-inset border-inset-border min-h-0 flex-1 overflow-y-auto rounded-su border font-mono text-[12px] leading-4.5">
                    {#each inspector.trace as { address, cells }, i}
                        <button role="row" title="Show in Program" class="hover:bg-primary/10 flex w-full px-1.5 text-left whitespace-pre {i % 2 ? 'bg-primary/4' : ''}" onclick={() => inspector.goTo(address)}>
                            <span role="cell" class="w-12 shrink-0">{cells[0]}</span>
                            <span role="cell" class="text-tertiary w-18 shrink-0">{cells[1]}</span>
                            <span role="cell" class="truncate">{cells[2]}</span>
                        </button>
                    {/each}
                </div>
            </SiBox>
        {:else}
            {#each [inspector.breakpoints, inspector.watchpoints] as guards, i}
                {const list = $derived(i ? 1 : 0)}
                <SiBox title={i ? 'Watchpoints' : 'Breakpoints'} tabs={i ? undefined : pages} class="flex-1">
                    <SiGuardList {guards} onadd={(address) => inspector.add(list, address)} onmove={(nr, address) => inspector.move(list, nr, address)}
                                 ontoggle={(nr) => inspector.toggle(list, nr)} onremove={(nr) => inspector.remove(list, nr)} />
                </SiBox>
            {/each}
        {/if}
    </div>
    <div class="order-1 flex shrink-0 flex-wrap gap-2 @min-[620px]:order-2 @min-[620px]:w-64 @min-[620px]:flex-col @min-[620px]:flex-nowrap @min-[620px]:overflow-y-auto">
        <SiBox title="Registers" class="shrink-0 grow">
            <div class="flex items-center gap-2">
                {@render number('PC', cpu.pc, 4)}
                {#if cpu.isBusy && c64.paused}<span class="text-small text-status-error whitespace-nowrap">Not in fetch phase</span>{/if}
            </div>
            <div class="grid w-fit grid-cols-3 gap-x-2 gap-y-1">{#each registers as [name, value]}{@render number(name, value, 2)}{/each}</div>
            <div class="flex gap-2.5">
                {#each [...flags, ['JAM', cpu.jammed] as const] as [name, on]}
                    <span class="text-tiny flex flex-col items-center gap-0.5 last:ml-auto" role="img" aria-label="{name}: {on ? 'on' : 'off'}">
                        <span class="size-3 rounded-[3px] border {on ? 'bg-accent border-accent' : 'bg-inset border-inset-border'}"></span>{name}
                    </span>
                {/each}
            </div>
        </SiBox>
        <SiBox title="Ports" class="shrink-0 grow">
            <div class="grid grid-cols-[repeat(4,auto)] justify-between gap-x-2 gap-y-1">
                {#each lines as { name, on, sources }}
                    {@render led(name, on)}
                    {#each sources as [source, mask]}{@render led(source, mask !== 0, true)}{/each}
                {/each}
                {@render led('RDY', cpu.rdy)}
            </div>
        </SiBox>
    </div>
</div>
