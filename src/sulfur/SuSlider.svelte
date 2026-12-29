<!-- A slider with an optional label in front and a text behind it (SuLabeledSlider) -->
<script lang="ts">
    let { value, min = 0, max = 100, step = 1, onmoved, label = '', name = label, text = '', enabled = true, vertical = false, class: style = '' }: {
        value: number, min?: number, max?: number, step?: number, onmoved: (value: number) => void,
        label?: string, name?: string, text?: string, enabled?: boolean, vertical?: boolean, class?: string } = $props();

    const pos = $derived(Math.max(0, Math.min(1, (value - min) / (max - min))));
</script>

<label class="flex min-w-0 items-center gap-1 {vertical ? 'h-full' : ''} {enabled ? '' : 'text-disabled'} {style}">
    {#if label}<span class="w-20 shrink-0 whitespace-nowrap">{label}:</span>{/if}
    <input type="range" data-vertical={vertical || undefined} aria-label={name} {min} {max} {step} {value} disabled={!enabled} title={text || String(value)} aria-valuetext={text || undefined}
           oninput={(e) => onmoved(Number(e.currentTarget.value))} style:--pos={pos}
           class="su-slider focus-visible:outline-accent rounded-su focus-visible:outline-2 {vertical ? 'h-full w-4.5' : 'h-4.5 min-w-0 flex-1'}">
    {#if text}<span class="min-w-20 shrink-0 text-right whitespace-nowrap tabular-nums">{text}</span>{/if}
</label>
