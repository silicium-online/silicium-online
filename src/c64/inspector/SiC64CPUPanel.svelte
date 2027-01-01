<!-- See SiC64CPUPanel.qml -->
<script lang="ts">
    import { onMount, tick } from 'svelte';
    import SuSymbol from '../../sulfur/SuSymbol.svelte';
    import SiLight from '../../emulator/inspector/SiLight.svelte';
    import SiNumberField from '../../emulator/inspector/SiNumberField.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import { formatNumber } from '../../emulator/inspector/numbers';
    import { useC64 } from '../context';

    const { c64 } = useC64();
    const { inspector } = c64;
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

    const registers = $derived([['A', cpu.a], ['X', cpu.x], ['Y', cpu.y], ['SP', cpu.sp], ['PP', cpu.port], ['↔', cpu.direction]] as const);
    const flags = $derived(([['N', 0x80], ['V', 0x40], ['B', 0x10], ['D', 0x08], ['I', 0x04], ['Z', 0x02], ['C', 0x01]] as const).map(([name, mask]) => [name, !!(cpu.flags & mask)] as const));

    // The sources of interrupts (see INTSRC_CIA and the others in CPUTypes.h)
    const lines = $derived([
        { name: 'IRQ', on: cpu.irq !== 0, sources: [['CIA 1', cpu.irq & 1], ['VICII', cpu.irq & 2], ['EPort', cpu.irq & 16]] as const },
        { name: 'NMI', on: cpu.nmi !== 0, sources: [['CIA 2', cpu.nmi & 1], ['Keyboard', cpu.nmi & 32], ['EPort', cpu.nmi & 16]] as const }
    ]);

    const markers = ['Set Breakpoint', 'Disable Breakpoint', 'Enable Breakpoint'];
</script>

{#snippet number(name: string, value: number, digits: number)}
    <span class="flex items-center justify-between gap-1">
        {name}:
        <output aria-label={name} class="bg-inset border-inset-border rounded-su border px-1 text-center font-mono text-[12px] {digits === 4 ? 'w-13' : 'w-9'}">{formatNumber(value, digits)}</output>
    </span>
{/snippet}

<SiPanel name="cpu">
    {#snippet controls()}
        <SiNumberField name="Go to Address" placeholder="Go to..." class="w-18" onselect={(address) => inspector.goTo(address)} />
    {/snippet}
    <div class="flex h-full min-h-64 min-w-90 gap-2">
        <div bind:this={list} role="table" aria-label="Program" class="bg-inset border-inset-border relative min-w-0 flex-1 overflow-y-auto rounded-su border font-mono text-[12px] leading-4.5">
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
                    <span role="cell" class="w-22 shrink-0 {isCurrent ? '' : 'text-tertiary'}">{cells[1]}</span>
                    <span role="cell" class="truncate">{cells[2]}</span>
                </div>
            {/each}
        </div>
        <div class="flex w-36 shrink-0 flex-col gap-3">
            <div class="grid grid-cols-2 gap-x-3 gap-y-1">
                {@render number('PC', cpu.pc, 4)}
                <span class="text-tiny text-status-error self-center leading-none">{cpu.isBusy && c64.paused ? 'Not in fetch phase' : ''}</span>
                {#each registers as [name, value]}{@render number(name, value, 2)}{/each}
            </div>
            <div class="flex justify-between">
                {#each flags as [name, on]}
                    <span class="text-tiny flex flex-col items-center gap-0.5" role="img" aria-label="{name}: {on ? 'on' : 'off'}">
                        <span class="size-3 rounded-[3px] border {on ? 'bg-accent border-accent' : 'bg-inset border-inset-border'}"></span>{name}
                    </span>
                {/each}
            </div>
            <div class="grid grid-cols-2 gap-x-3">
                {#each lines as { name, on, sources }}
                    <div class="flex flex-col gap-1">
                        <SiLight {name} {on} />
                        {#each sources as [source, mask]}<SiLight name={source} on={mask !== 0} small />{/each}
                    </div>
                {/each}
            </div>
            <div class="grid grid-cols-2 gap-x-3"><SiLight name="RDY" on={cpu.rdy} /><SiLight name="JAM" on={cpu.jammed} /></div>
        </div>
    </div>
</SiPanel>
