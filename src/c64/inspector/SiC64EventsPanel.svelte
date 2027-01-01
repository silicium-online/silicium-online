<!-- See SiC64EventsPanel.qml -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import { formatNumber } from '../../emulator/inspector/numbers';
    import { useC64 } from '../context';

    const { inspector } = useC64().c64;
    const { clocks, slots } = $derived(inspector.events);
    onMount(() => inspector.watch('events'));

    const names = ['CPU Cycles', 'VICII Frames', 'CIA 1 Cycles', 'CIA 2 Cycles'];
    const columns = [
        { text: 'Slot', width: 'w-10' }, { text: 'Event', width: 'w-29' }, { text: 'Trigger', width: 'w-19' },
        { text: 'Frame', width: 'w-10' }, { text: 'Position', width: 'w-14' }, { text: 'Due in', width: 'flex-1' }
    ];
    const signed = (value: number) => value > 0 ? `+${value}` : String(value);
</script>

<SiPanel name="events">
    <div class="flex h-full min-h-40 min-w-95 flex-col gap-1.5">
        <div class="grid grid-cols-2 gap-x-4 gap-y-0.5">
            {#each names as name, i}
                <span class="flex justify-between">{name}:<output aria-label={name} class="font-mono text-[12px]">{clocks[i]}</output></span>
            {/each}
        </div>
        <div role="table" aria-label="Events" class="bg-inset border-inset-border flex min-h-0 flex-1 flex-col rounded-su border">
            <div role="row" class="border-inset-border text-small flex shrink-0 border-b px-1.5 leading-4.5">
                {#each columns as { text, width }}<span role="columnheader" class="shrink-0 {width}">{text}</span>{/each}
            </div>
            <div class="min-h-0 flex-1 overflow-y-auto font-mono text-[11px] leading-4.5">
                {#each slots as { slot, name, trigger }, i}
                    {const cells = $derived(trigger ? [
                        slot, name, trigger.clock, signed(trigger.frame), `${formatNumber(trigger.line, 3)}:${formatNumber(trigger.cycle, 3)}`, trigger.due
                    ] : [slot, name])}
                    <div role="row" class="flex px-1.5 {trigger && trigger.due <= 0 ? 'bg-accent text-accent-text' : i % 2 ? 'bg-primary/4' : ''} {trigger ? '' : 'text-tertiary'}">
                        {#each cells as cell, i}<span role="cell" class="shrink-0 truncate {columns[i].width}">{cell}</span>{/each}
                    </div>
                {/each}
            </div>
        </div>
    </div>
</SiPanel>
