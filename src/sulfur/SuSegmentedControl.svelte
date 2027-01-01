<!-- Selects one of several pages (SuSegmentedControl) -->
<script lang="ts">
    let { items, current, onselect }: { items: string[], current: number, onselect: (index: number) => void } = $props();
</script>

<div role="tablist" class="su-bezel su-fill divide-widget-border flex divide-x overflow-hidden">
    {#each items as item, i}
        <button role="tab" aria-selected={current === i} onclick={() => onselect(i)}
                class="h-5 px-3 {current === i ? 'su-fill-accent text-accent-text' : 'active:su-fill-down'}">{item}</button>
    {/each}
</div>
