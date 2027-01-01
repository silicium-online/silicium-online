<!-- The toolbar of an inspector (see SiC64InspectorToolbar.qml). If it is too narrow, a second row is used. -->
<script lang="ts">
    import SuBarGroup from '../../sulfur/SuBarGroup.svelte';
    import SuBarButton from '../../sulfur/SuBarButton.svelte';
    import SuCheckBox from '../../sulfur/SuCheckBox.svelte';
    import { preferences } from '../../preferences.svelte';
    import SiNumberField from './SiNumberField.svelte';
    import { formatNumber, numberFormats } from './numbers';
    import type { Debugger } from './debugger';

    let { emulator, title, onclose }: { emulator: Debugger, title: string, onclose: () => void } = $props();

    const { beam, trap } = $derived(emulator.inspector);
    const canStep = $derived(emulator.poweredOn && emulator.paused);
    const { side, format } = $derived(preferences.inspector);
    const formatItems = $derived(numberFormats.map(({ text, value }) => ({ text, checked: format === value, action: () => preferences.set('inspector', { format: value }) })));
</script>

<div class="bg-toolbar border-toolbar-border flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-2 py-1">
    <h2 class="font-bold">{title}</h2>
    <div class="small:gap-2 flex gap-1">
        <SuBarGroup>
            <SuBarButton symbol={canStep ? 'play-circle' : 'pause-circle'} text={canStep ? 'Run' : 'Pause'} enabled={emulator.poweredOn} onclick={() => emulator.runOrPause()} />
        </SuBarGroup>
        <SuBarGroup>
            <SuBarButton symbol="arrow-elbow-down-right" text="Step Into" enabled={canStep} onclick={() => emulator.step('into')} />
            <SuBarButton symbol="arrow-bend-right-down" text="Step Over" enabled={canStep} onclick={() => emulator.step('over')} />
        </SuBarGroup>
        <SuBarGroup>
            <SuBarButton symbol="pulse" text="Step Cycle" enabled={canStep} onclick={() => emulator.step('cycle')} />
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
                <SuBarButton symbol="square-half-bottom" text="Below the Screen" right checked={side === 'bottom'} onclick={() => preferences.set('inspector', { side: 'bottom' })} />
                <SuBarButton symbol="square-half" text="Right of the Screen" right checked={side === 'right'} onclick={() => preferences.set('inspector', { side: 'right' })} />
            </SuBarGroup>
            <SuBarGroup><SuBarButton symbol="x-circle" text="Close" right onclick={onclose} /></SuBarGroup>
        </div>
    </div>
</div>
