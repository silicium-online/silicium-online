<!-- Shows an installed ROM. Another one can be chosen, or dropped as a file (SiRomDropView). -->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import SuComboBox from '../sulfur/SuComboBox.svelte';
    import SuSymbol from '../sulfur/SuSymbol.svelte';
    import { romName, type RomInfo } from '../hub/roms.svelte';
    import { chooseFiles } from './files';

    let { name, hint, image, rom, library, enabled = true, oninstall, ondelete, extra }: {
        name: string, hint: string, image: string, rom: RomInfo | null, library: RomInfo[], enabled?: boolean,
        oninstall: (source: File | RomInfo) => void, ondelete: () => void, extra?: Snippet } = $props();

    let dragging = $state(false);

    const known = $derived(rom && !library.some(({ crc }) => crc === rom.crc) ? [rom, ...library] : library);
    const items = $derived([{ text: 'None', value: '' }, ...known.map((info) => ({ text: romName(info), value: info.crc }))]);

    function choose(crc: string) {
        const info = library.find((info) => info.crc === crc);
        if (info) oninstall(info); else if (!crc && rom) ondelete();
    }

    function ondragover(e: DragEvent) {
        dragging = enabled && !!e.dataTransfer?.types.includes('Files');
    }

    function ondrop(e: DragEvent) {
        const file = e.dataTransfer?.files[0];
        if (dragging && file) oninstall(file);
        dragging = false;
    }
</script>

<div class="flex w-full max-w-90 items-center gap-2 {enabled ? '' : 'opacity-40'}">
    <button aria-label="{name}: Select a file" disabled={!enabled} {ondragover} {ondrop} ondragleave={() => dragging = false}
            onclick={() => chooseFiles(([file]) => { if (file) oninstall(file); }, { multiple: false })}
            class="border-tertiary/40 bg-primary/5 enabled:hover:bg-primary/15 size-32 shrink-0 rounded-lg border-2 p-1.5 transition-colors
                   {dragging ? 'border-accent! bg-primary/15' : ''}">
        <img src={image} alt="" class="pointer-events-none size-full object-contain">
    </button>
    <div class="flex min-w-0 flex-1 flex-col gap-2">
        <SuComboBox {name} {items} value={rom ? rom.crc : undefined} placeholder={name} {enabled} onselect={choose} />
        <div class="text-small min-h-8">
            <div class="text-secondary">{rom ? rom.revision : hint}</div>
            <div class="text-tertiary">{rom?.released}</div>
        </div>
        {@render extra?.()}
        <button aria-label="{name}: Remove" title="Remove" disabled={!enabled || !rom} class="text-accent disabled:text-disabled flex self-start" onclick={ondelete}>
            <SuSymbol symbol="trash" />
        </button>
    </div>
</div>
