<!-- A combo box with an optional label in front (SuLabeledComboBox). The items appear in the menu of the browser. -->
<script lang="ts" generics="T extends string | number">
    let { items, value, onselect, label = '', name = label, placeholder = '', enabled = true, class: style = '' }: {
        items: { text: string, value: T, enabled?: boolean }[], value: T | undefined, onselect: (value: T) => void,
        label?: string, name?: string, placeholder?: string, enabled?: boolean, class?: string } = $props();

    // The position is -1 if the value doesn't belong to one of the items
    const current = $derived(items.findIndex((item) => item.value === value));

    // The owner changes the value. Until then, the box shows the old one.
    function onchange(e: Event & { currentTarget: HTMLSelectElement }) {
        const { value } = items[Number(e.currentTarget.value)];
        e.currentTarget.value = String(current);
        onselect(value);
    }
</script>

<label class="flex min-w-0 items-center gap-1 {style}">
    {#if label}<span class="w-20 shrink-0 whitespace-nowrap {enabled ? '' : 'text-disabled'}">{label}:</span>{/if}
    <span class="relative min-w-0 flex-1">
        <select aria-label={name} disabled={!enabled} value={String(current)} {onchange}
                class="bg-inset border-inset-border focus-visible:outline-accent h-5.5 w-full appearance-none truncate rounded-su border pr-6 pl-2.5
                       focus-visible:outline-2 disabled:text-disabled">
            {#if current < 0}<option value="-1" disabled hidden>{placeholder}</option>{/if}
            {#each items as item, i}<option value={String(i)} disabled={item.enabled === false}>{item.text}</option>{/each}
        </select>
        <span class="bg-accent pointer-events-none absolute inset-y-px right-px flex w-4.75 items-center justify-center rounded-r-[3px] {enabled ? '' : 'opacity-40'}">
            <span class="border-t-accent-text border-x-4 border-t-5 border-x-transparent"></span>
        </span>
    </span>
</label>
