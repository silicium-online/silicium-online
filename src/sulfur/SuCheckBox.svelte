<!-- A check box with a text (SuLabeledCheckBox). The label in front of it is as wide as the one of a combo box. -->
<script lang="ts">
    import SuSymbol from './SuSymbol.svelte';

    let { text = '', label, name = text, checked, enabled = true, onselect }: {
        text?: string, label?: string, name?: string, checked: boolean, enabled?: boolean, onselect: (checked: boolean) => void } = $props();

    // The owner changes the value. Until then, the box shows the old one.
    function onchange(e: Event & { currentTarget: HTMLInputElement }) {
        const box = e.currentTarget, value = box.checked;
        box.checked = checked;
        onselect(value);
    }
</script>

<label class="flex min-w-0 items-center gap-1 {enabled ? '' : 'text-disabled'}">
    {#if label !== undefined}<span class="w-20 shrink-0 whitespace-nowrap">{label && `${label}:`}</span>{/if}
    <span class="relative flex size-4 shrink-0">
        <input type="checkbox" aria-label={name} {checked} disabled={!enabled} {onchange}
               class="bg-inset border-inset-border checked:bg-accent checked:border-accent focus-visible:outline-accent size-full appearance-none rounded-su border
                      focus-visible:outline-2 disabled:opacity-40">
        {#if checked}<span class="pointer-events-none absolute inset-0 flex items-center justify-center text-white"><SuSymbol symbol="check" size={12} /></span>{/if}
    </span>
    {text}
</label>
