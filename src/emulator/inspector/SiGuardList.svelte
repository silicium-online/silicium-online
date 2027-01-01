<!-- A list of breakpoints or watchpoints the user can edit in place (see SuEditableList.qml) -->
<script lang="ts">
    import SuSymbol from '../../sulfur/SuSymbol.svelte';
    import SiNumberField from './SiNumberField.svelte';

    type Guard = { address: number, enabled: boolean };

    let { guards, digits = 4, placeholder = 'Enter Address...', onadd, onmove, ontoggle, onremove }: {
        guards: Guard[], digits?: number, placeholder?: string, onadd: (address: number) => void, onmove: (nr: number, address: number) => void,
        ontoggle: (nr: number) => void, onremove: (nr: number) => void } = $props();
</script>

<div class="bg-inset border-inset-border min-h-16 flex-1 overflow-y-auto rounded-su border p-1">
    {#each guards as { address, enabled }, nr}
        <div class="flex items-center gap-1.5 py-0.5">
            <button aria-label={enabled ? 'Disable' : 'Enable'} title={enabled ? 'Disable' : 'Enable'} class="flex size-5 items-center justify-center" onclick={() => ontoggle(nr)}>
                <span class="size-2.5 rounded-full {enabled ? 'bg-accent' : 'bg-disabled'}"></span>
            </button>
            <SiNumberField name="Address" value={address} {digits} class="flex-1 {enabled ? '' : 'text-tertiary'}" onselect={(value) => onmove(nr, value)} />
            <button aria-label="Delete" title="Delete" class="text-tertiary hover:text-primary flex" onclick={() => onremove(nr)}><SuSymbol symbol="trash" size={18} /></button>
        </div>
    {/each}
    <div class="flex items-center py-0.5 pr-6 pl-6.5">
        <SiNumberField name="New Address" {digits} {placeholder} class="flex-1" onselect={onadd} />
    </div>
</div>
