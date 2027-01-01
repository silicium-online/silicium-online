<!-- The title of a panel, which is also a menu for choosing another one -->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import type { PanelName } from '../../preferences.svelte';
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import { choosePanel, openPanels, useInspector } from './panels';

    let { name, controls }: { name: PanelName, controls?: Snippet } = $props();
    const inspector = useInspector();

    // The screen can't be closed. It only changes places with the other panels.
    const items = $derived([{ text: 'Screen', value: 'screen' as PanelName }, ...inspector().panels]
        .map((item) => ({ ...item, enabled: name !== 'screen' || openPanels().includes(item.value) })));
</script>

<div class="flex h-8.5 shrink-0 items-center gap-2 px-2">
    <SuComboBox name="Panel" class="w-30 shrink-0 font-bold" {items} value={name} onselect={(value) => choosePanel(name, value)} />
    <div class="flex min-w-0 flex-1 items-center justify-end gap-2">{@render controls?.()}</div>
</div>
