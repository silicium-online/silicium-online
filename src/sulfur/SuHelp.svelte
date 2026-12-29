<!-- A control with a button that shows and hides an explanation (SuHelpButton, HelpBox) -->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import { slide } from 'svelte/transition';
    import SuSymbol from './SuSymbol.svelte';

    let { text, children }: { text: string, children: Snippet } = $props();

    let open = $state(false);
</script>

<div>
    <div class="flex items-center gap-1">
        {@render children()}
        <button aria-label="Help" aria-expanded={open} class="flex shrink-0 {open ? 'text-accent' : 'text-tertiary hover:text-primary'}" onclick={() => open = !open}>
            <SuSymbol symbol="question" size={18} />
        </button>
    </div>
    {#if open}<p class="bg-surface-elevated text-secondary mt-2 rounded-su p-2" transition:slide={{ duration: 200 }}>{text}</p>{/if}
</div>
