<!-- An input field for a number, with an optional label in front and a text behind it (SuLabeledNumberInput) -->
<script lang="ts">
    let { value, min = 0, max = 999999, onedited, label = '', name = label, text = '', enabled = true }: {
        value: number, min?: number, max?: number, onedited: (value: number) => void,
        label?: string, name?: string, text?: string, enabled?: boolean } = $props();

    // Afterwards, the field shows the value of the owner again
    function onchange(e: Event & { currentTarget: HTMLInputElement }) {
        const field = e.currentTarget, input = field.value.trim();
        field.value = String(value);
        if (/^\d+$/.test(input)) onedited(Math.max(min, Math.min(max, Number(input))));
    }
</script>

<label class="flex min-w-0 items-center gap-1 {enabled ? '' : 'text-disabled'}">
    {#if label}<span class="w-20 shrink-0 whitespace-nowrap">{label}</span>{/if}
    <input type="text" inputmode="numeric" autocomplete="off" aria-label={name} value={String(value)} disabled={!enabled} {onchange}
           onkeydown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
           class="bg-inset border-inset-border focus-visible:outline-accent h-5.5 w-12 shrink-0 rounded-su border px-1.5 select-text focus-visible:outline-2 disabled:text-disabled">
    <span class="min-w-0">{text}</span>
</label>
