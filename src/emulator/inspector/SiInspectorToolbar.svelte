<!-- The toolbar of the inspector (see SiC64InspectorToolbar.qml). It lies above the grid and belongs to all panels. -->
<script lang="ts">
    import SuBarGroup from '../../sulfur/SuBarGroup.svelte';
    import SuBarButton from '../../sulfur/SuBarButton.svelte';
    import SuCheckBox from '../../sulfur/SuCheckBox.svelte';
    import { preferences } from '../../preferences.svelte';
    import SiNumberField from './SiNumberField.svelte';
    import { formatNumber, numberFormats } from './numbers';
    import type { InspectorProps } from './panels';
    import { takeFocus } from './focus';

    let { emulator, onclose }: InspectorProps = $props();

    const { beam, trap } = $derived(emulator.inspector);
    const canStep = $derived(emulator.poweredOn && emulator.paused);
    const { format, layout } = $derived(preferences.inspector);
    const layouts = [
        { symbol: 'squares-four', text: 'Grid', value: 'grid' },
        { symbol: 'split-left', text: 'Split Left Column', value: 'splitLeft' }, { symbol: 'split-right', text: 'Split Right Column', value: 'splitRight' },
        { symbol: 'columns', text: 'Two Columns', value: 'columns' }, { symbol: 'rows', text: 'Two Rows', value: 'rows' }
    ] as const;
    const formatItems = $derived(numberFormats.map(({ text, value }) => ({ text, checked: format === value, action: () => preferences.set('inspector', { format: value }) })));
</script>

<!-- svelte-ignore a11y_interactive_supports_focus, a11y_no_noninteractive_element_interactions -->
<div role="toolbar" aria-label="Inspector" data-inspector tabindex="-1" onmousedown={takeFocus} onfocusin={() => emulator.releaseKeys()}
     class="bg-toolbar border-toolbar-border relative z-20 flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b px-2 py-1 outline-none">
    <div class="small:gap-2 flex gap-1">
        <SuBarGroup>
            <SuBarButton symbol={canStep ? 'play-circle' : 'pause-circle'} text={canStep ? 'Run' : 'Pause'} enabled={emulator.poweredOn} onclick={() => emulator.runOrPause()} />
        </SuBarGroup>
        <SuBarGroup>
            <SuBarButton symbol="arrow-elbow-down-right" text="Step Into" enabled={canStep} onclick={() => emulator.step('into')} />
            <SuBarButton symbol="arrow-bend-right-down" text="Step Over" enabled={canStep} onclick={() => emulator.step('over')} />
        </SuBarGroup>
        <SuBarGroup>
            {#if emulator.stepsCycles}<SuBarButton symbol="pulse" text="Step Cycle" enabled={canStep} onclick={() => emulator.step('cycle')} />{/if}
            <SuBarButton symbol="arrow-line-right" text="Finish Line" enabled={canStep} onclick={() => emulator.step('line')} />
            <SuBarButton symbol="arrow-line-down" text="Finish Frame" enabled={canStep} onclick={() => emulator.step('frame')} />
        </SuBarGroup>
    </div>
    <div class="flex items-center gap-1">
        <SuCheckBox text="Break at" checked={trap.enabled} onselect={(enabled) => emulator.inspector.setTrap({ enabled })} />
        <SiNumberField name="Rasterline" value={trap.line} digits={3} enabled={trap.enabled} class="ml-1 w-10 text-center" onselect={(line) => emulator.inspector.setTrap({ line })} />
        :
        <SiNumberField name="Cycle" value={trap.cycle} digits={3} enabled={trap.enabled} class="w-10 text-center" onselect={(cycle) => emulator.inspector.setTrap({ cycle })} />
    </div>
    <div class="ml-auto flex items-center gap-2">
        <span title="Frame : Rasterline : Cycle" class="bg-inset border-inset-border min-w-28 rounded-full border px-2 py-0.5 text-center font-mono text-[12px]"
            >{formatNumber(beam.frame, 0)}:{formatNumber(beam.line, 3)}:{formatNumber(beam.cycle, 3)}</span>
        <div class="small:gap-2 flex gap-1">
            <SuBarGroup><SuBarButton symbol="hash" text="Number Format" right items={formatItems} /></SuBarGroup>
            <SuBarGroup>
                {#each layouts as { symbol, text, value }}
                    <SuBarButton {symbol} {text} right checked={layout === value} onclick={() => preferences.set('inspector', { layout: value })} />
                {/each}
            </SuBarGroup>
            <SuBarGroup><SuBarButton symbol="x-circle" text="Close Inspector" right onclick={onclose} /></SuBarGroup>
        </div>
    </div>
</div>
