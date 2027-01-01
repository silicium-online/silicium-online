<!-- The title of a panel, which is also a menu for choosing another one -->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import type { PanelName } from '../../preferences.svelte';
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import { choosePanel, openPanels, useInspector } from './panels';

    const inspector = useInspector();
    let { name, cell = openPanels(inspector()).indexOf(name), controls }: { name: PanelName, cell?: number, controls?: Snippet } = $props();

    const items = $derived([{ text: 'Screen', value: 'screen' as PanelName }, ...inspector().panels, { text: 'None', value: 'none' as PanelName }]
        .map((item) => ({ ...item, enabled: item.value === 'none' || item.value === name || !openPanels(inspector()).includes(item.value) })));
</script>

<div class="flex h-8.5 shrink-0 items-center gap-2 px-2">
    <SuComboBox name="Panel" class="w-34 shrink-0 font-bold" {items} value={name} onselect={(value) => choosePanel(inspector(), cell, value)} />
    <div class="flex min-w-0 flex-1 items-center justify-end gap-2">{@render controls?.()}</div>
</div>
