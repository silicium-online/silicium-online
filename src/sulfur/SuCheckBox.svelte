<!-- A check box with a text (SuLabeledCheckBox) -->
<script lang="ts">
    import SuSymbol from './SuSymbol.svelte';

    let { text, checked, onselect }: { text: string, checked: boolean, onselect: (checked: boolean) => void } = $props();
</script>

<label class="flex min-w-0 items-center gap-1">
    <span class="relative flex size-4 shrink-0">
        <input type="checkbox" {checked} onchange={(e) => onselect(e.currentTarget.checked)}
               class="bg-inset border-inset-border checked:bg-accent checked:border-accent focus-visible:outline-accent size-full appearance-none rounded-su border
                      focus-visible:outline-2">
        {#if checked}<span class="pointer-events-none absolute inset-0 flex items-center justify-center text-white"><SuSymbol symbol="check" size={12} /></span>{/if}
    </span>
    {text}
</label>
