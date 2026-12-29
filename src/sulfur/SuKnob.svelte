<!-- A knob that is turned with the mouse or the arrow keys (SuKnob) -->
<script lang="ts">
    let { value, min = 0, max = 100, onmoved, text = '', left = '', right = '', name = text, enabled = true }: {
        value: number, min?: number, max?: number, onmoved: (value: number) => void,
        text?: string, left?: string, right?: string, name?: string, enabled?: boolean } = $props();

    // The knob turns by 140 degrees in both directions
    const range = 140;

    const pos = $derived(Math.max(0, Math.min(1, (value - min) / (max - min))));

    function moveTo(target: number) {
        const result = Math.round(Math.max(min, Math.min(max, target)));
        if (result !== value) onmoved(result);
    }

    // Turns the handle towards the mouse
    function turn(e: PointerEvent & { currentTarget: HTMLElement }) {
        const { x, y, width, height } = e.currentTarget.getBoundingClientRect();
        const dx = e.clientX - x - width / 2, dy = e.clientY - y - height / 2;
        if (Math.hypot(dx, dy) < 3) return;
        const target = Math.max(-range, Math.min(range, Math.atan2(dx, -dy) * 180 / Math.PI)) / range * 0.5 + 0.5;

        // Don't jump from one end to the other
        if (Math.abs(target - pos) > 0.7) return;
        moveTo(min + target * (max - min));
    }

    function onpointerdown(e: PointerEvent & { currentTarget: HTMLElement }) {
        if (!enabled || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        turn(e);
    }

    function onkeydown(e: KeyboardEvent) {
        const step = (max - min) / 100;
        const targets: Record<string, number> = {
            ArrowUp: value + step, ArrowRight: value + step, ArrowDown: value - step, ArrowLeft: value - step,
            PageUp: value + 10 * step, PageDown: value - 10 * step, Home: min, End: max };
        if (!enabled || !(e.key in targets)) return;
        e.preventDefault();
        moveTo(targets[e.key]);
    }
</script>

<div class="text-tiny flex flex-col items-center gap-1 {enabled ? 'text-tertiary' : 'text-disabled'}">
    <div class="flex items-center gap-1">
        {#if left}<span>{left}</span>{/if}
        <div role="slider" aria-label={name} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-disabled={!enabled} tabindex={enabled ? 0 : -1}
             title={String(Math.round(value))} {onpointerdown} onpointermove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) turn(e); }} {onkeydown}
             class="bg-surface-elevated border-background-border focus-visible:outline-accent size-7 touch-none rounded-full border focus-visible:outline-2">
            <div class="flex size-full justify-center pt-0.5" style:transform="rotate({(2 * pos - 1) * range}deg)">
                <div class="size-1.5 rounded-full {enabled ? 'bg-primary' : 'bg-disabled'}"></div>
            </div>
        </div>
        {#if right}<span>{right}</span>{/if}
    </div>
    {#if text}<span class="whitespace-nowrap">{text}</span>{/if}
</div>
