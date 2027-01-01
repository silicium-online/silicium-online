<!-- The event slots of an emulator -->
<script lang="ts">
    import type { Event } from './events';
    import { formatNumber } from './numbers';

    let { slots }: { slots: Event[] } = $props();

    const columns = [
        { text: 'Slot', width: 'w-10' }, { text: 'Event', width: 'w-29' }, { text: 'Trigger', width: 'w-21' },
        { text: 'Frame', width: 'w-10' }, { text: 'Position', width: 'w-14' }, { text: 'Due in', width: 'flex-1' }
    ];
    const signed = (value: number) => value > 0 ? `+${value}` : String(value);
</script>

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
