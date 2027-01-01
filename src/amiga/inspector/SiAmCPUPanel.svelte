<!-- See SiAmCPUPanel.qml. The registers need a lot of space, so they are located below the program. -->
<script lang="ts">
    import { onMount, tick } from 'svelte';
    import SuSymbol from '../../sulfur/SuSymbol.svelte';
    import SiNumberField from '../../emulator/inspector/SiNumberField.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiValue from '../../emulator/inspector/SiValue.svelte';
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

    // Some registers and flags only exist in newer processors (see CPURev)
    const is68010 = $derived(amiga.config['CPU.REVISION'] >= 1);
    const is68020 = $derived(amiga.config['CPU.REVISION'] >= 2);

    const registers = $derived([
        ...cpu.d.map((value, i) => ({ name: `D${i}`, value, enabled: true })), ...cpu.a.map((value, i) => ({ name: `A${i}`, value, enabled: true })),
        { name: 'PC', value: cpu.pc0, enabled: true }, { name: 'USP', value: cpu.usp, enabled: true }, { name: 'ISP', value: cpu.isp, enabled: true }, { name: 'MSP', value: cpu.msp, enabled: is68020 }
    ]);
    const flags = $derived(([
        [is68020 ? 'T1' : 'T', 15, true], ['T0', 14, is68020], ['S', 13, true], ['M', 12, is68020], ['I2', 10, true], ['I1', 9, true], ['I0', 8, true],
        ['X', 4, true], ['N', 3, true], ['Z', 2, true], ['V', 1, true], ['C', 0, true]] as const).map(([name, bit, enabled]) => ({ name, on: !!(cpu.sr >> bit & 1), enabled })));

    const markers = ['Set Breakpoint', 'Disable Breakpoint', 'Enable Breakpoint'];
</script>

{#snippet flag(name: string, on: boolean, enabled = true)}
    <span class="text-tiny flex min-w-3.5 flex-col items-center gap-0.5 leading-none {enabled ? '' : 'text-disabled'}" role="img" aria-label="{name}: {on ? 'on' : 'off'}">
        <span class="size-3 rounded-[3px] border {on ? 'bg-accent border-accent' : 'bg-inset border-inset-border'}"></span>{name}
    </span>
{/snippet}

<SiPanel name="cpu">
    {#snippet controls()}
        <SiNumberField name="Go to Address" placeholder="Go to..." digits={amiga.addressDigits} class="w-22" onselect={(address) => inspector.goTo(address)} />
    {/snippet}
    <div class="flex h-full min-h-64 min-w-96 flex-col gap-1.5">
        <div bind:this={list} role="table" aria-label="Program" class="bg-inset border-inset-border relative min-h-0 flex-1 overflow-y-auto rounded-su border font-mono text-[12px] leading-4.5">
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
        <div class="grid grid-cols-[repeat(4,max-content)] justify-between gap-y-0.5">
            {#each registers as { name, value, enabled }}<SiValue {name} {value} digits={8} small {enabled} />{/each}
        </div>
        <div class="flex justify-between">
            <SiValue name="VBR" value={cpu.vbr} digits={8} small enabled={is68010} />
            <SiValue name="IRD" value={cpu.ird} digits={4} small />
            <SiValue name="IRC" value={cpu.irc} digits={4} small />
            <SiValue name="CACR" value={cpu.cacr} small enabled={is68020} />
            <SiValue name="CAAR" value={cpu.caar} small enabled={is68020} />
        </div>
        <div class="flex items-center justify-between">
            <div class="flex">{#each flags as { name, on, enabled }}{@render flag(name, on, enabled)}{/each}</div>
            {@render flag('HLT', cpu.halted)}
            <SiValue name="IPL" value={cpu.ipl} digits={1} small />
            <SiValue name="FC" value={cpu.fc} digits={1} small />
            <SiValue name="SFC" value={cpu.sfc} digits={1} small enabled={is68010} />
            <SiValue name="DFC" value={cpu.dfc} digits={1} small enabled={is68010} />
        </div>
    </div>
</SiPanel>
