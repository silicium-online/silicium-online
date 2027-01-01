<!-- The frame of a panel. There is one layout for all sizes: more space only makes the lists larger. A panel has to fit into a
     quarter of the window, which means about 400 x 300 pixels. If there is less space, it scrolls. -->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import type { PanelName } from '../../preferences.svelte';
    import SiPanelHeader from './SiPanelHeader.svelte';
    import { takeFocus } from './focus';
    import { useInspector } from './panels';

    let { name, cell, fills = false, controls, children }: {
        name: PanelName, cell?: number, controls?: Snippet, children?: Snippet,
        fills?: boolean                                     // No margins
    } = $props();
    const inspector = useInspector();
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_no_noninteractive_tabindex -->
<section data-inspector aria-label={inspector().panels.find(({ value }) => value === name)?.text ?? 'None'} tabindex="-1" onmousedown={takeFocus}
         onfocusin={() => inspector().emulator.releaseKeys()} class="bg-background text-primary flex h-full flex-col outline-none">
    <SiPanelHeader {name} {cell} {controls} />
    <div class="min-h-0 flex-1 overflow-auto {fills ? '' : 'px-2 pb-2'}">{@render children?.()}</div>
</section>
