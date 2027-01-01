<!-- See SiAmCopperPanel.qml, which shows both Copper lists side by side.
     Like the Agnus panel, this one is made for the full height of a column. -->
<script lang="ts">
    import { onMount, tick } from 'svelte';
    import SuCheckBox from '../../sulfur/SuCheckBox.svelte';
    import SuSegmentedControl from '../../sulfur/SuSegmentedControl.svelte';
    import SuSymbol from '../../sulfur/SuSymbol.svelte';
    import SiGuardList from '../../emulator/inspector/SiGuardList.svelte';
    import SiLight from '../../emulator/inspector/SiLight.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiSection from '../../emulator/inspector/SiSection.svelte';
    import SiValue from '../../emulator/inspector/SiValue.svelte';
    import { digitCount, formatNumber } from '../../emulator/inspector/numbers';
    import { useAmiga } from '../context';

    const { inspector } = useAmiga().amiga;
    const { copper } = $derived(inspector);
    onMount(() => inspector.watch('copper'));

    let list: HTMLElement;

    // Scrolls as little as possible (see SiAmCPUPanel)
    $effect(() => {
        const { address } = inspector.copperTarget;
        void tick().then(() => {
            const row = list?.querySelector<HTMLElement>(`[data-address="${address}"]`);
            if (!row) return;
            const top = row.offsetTop, bottom = top + row.offsetHeight;
            if (top < list.scrollTop) list.scrollTop = top;
            else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
        });
    });

    const markers = ['Set Breakpoint', 'Disable Breakpoint', 'Enable Breakpoint'];
</script>

{#snippet button(symbol: 'minus' | 'plus' | 'arrow-left', text: string, enabled: boolean, onclick: () => void)}
    <button aria-label={text} title={text} disabled={!enabled} {onclick} class="su-bezel su-fill active:su-fill-down disabled:text-disabled flex h-4.5 w-6 items-center justify-center"><SuSymbol {symbol} size={14} /></button>
{/snippet}

<SiPanel name="copper">
    {#snippet controls()}
        <SuCheckBox text="Symbolic" checked={inspector.symbolic} onselect={(symbolic) => inspector.select({ symbolic })} />
        <SuSegmentedControl items={['List 1', 'List 2']} current={inspector.selectedCopperList} onselect={(selectedCopperList) => inspector.select({ selectedCopperList })} />
    {/snippet}
    <div class="flex h-full min-h-110 min-w-95 flex-col gap-4">
        <div class="flex min-h-0 flex-1 flex-col gap-1.5">
            <div bind:this={list} role="table" aria-label="Copper List" class="bg-inset border-inset-border relative min-h-0 flex-1 overflow-y-auto rounded-su border font-mono text-[12px] leading-4.5">
                {#each inspector.copperList as { address, breakpoint, illegal, text }, i}
                    {const isCurrent = $derived(address === copper.pc)}
                    <div role="row" tabindex="-1" data-address={address} aria-current={isCurrent} ondblclick={() => inspector.toggleBreakpoint(address, 2)}
                         class="flex items-center gap-2 pr-1 whitespace-pre {isCurrent ? 'bg-accent text-accent-text' : i % 2 ? 'bg-primary/4' : ''} {isCurrent ? '' : i >= inspector.copperLength ? 'text-tertiary' : illegal ? 'text-status-warning' : ''}">
                        <button aria-label={markers[breakpoint]} title={markers[breakpoint]} class="group -mr-2 flex h-4.5 w-5 shrink-0 items-center justify-center"
                                onclick={() => inspector.cycleBreakpoint(address, 2)} ondblclick={(e) => e.stopPropagation()}>
                            <span class="size-2.5 rounded-full {breakpoint === 1 ? isCurrent ? 'bg-accent-text' : 'bg-accent' : breakpoint ? isCurrent ? 'bg-accent-text/50' : 'bg-disabled' : 'group-hover:bg-primary/15'}"></span>
                        </button>
                        <span role="cell" class="shrink-0" style:width="{digitCount(6)}ch">{formatNumber(address, 6)}</span>
                        <span role="cell" title={illegal ? `${text} (illegal)` : text} class="truncate">{text}</span>
                    </div>
                {/each}
            </div>
            <div class="flex items-center justify-end gap-1">
                <span class="mr-auto">{inspector.copperLength} instruction{inspector.copperLength === 1 ? '' : 's'}</span>
                {@render button('minus', 'Show Less', inspector.extraRows[inspector.selectedCopperList] > 0, () => inspector.addCopperRows(-1))}
                {@render button('plus', 'Show More', true, () => inspector.addCopperRows(1))}
            </div>
        </div>
        <div class="grid h-45 max-w-140 shrink-0 grid-cols-2 gap-x-4">
            <SiSection title="Registers" class="gap-1.5!">
                <div class="flex items-center justify-between">
                    <span>COPPC:</span>
                    <div class="flex items-center gap-1.5">
                        {@render button('arrow-left', 'Show in List', inspector.currentCopperList >= 0, () => inspector.goToCopperPc())}
                        <SiValue name="COPPC" value={copper.pc} digits={6} hidesName />
                    </div>
                </div>
                {#each copper.locations as value, i}<SiValue name="COP{i + 1}LC" {value} digits={6} />{/each}
                {#each copper.instructions as value, i}<SiValue name="COP{i + 1}INS" {value} digits={4} />{/each}
                <div class="mt-1"><SiLight name="CDANG" on={copper.danger} /></div>
            </SiSection>
            <SiSection title="Breakpoints" class="min-h-0 gap-1.5!">
                <SiGuardList guards={inspector.copperBreakpoints} digits={6} onadd={(address) => inspector.add(2, address)} onmove={(nr, address) => inspector.move(2, nr, address)}
                             ontoggle={(nr) => inspector.toggle(2, nr)} onremove={(nr) => inspector.remove(2, nr)} />
            </SiSection>
        </div>
    </div>
</SiPanel>
