<script lang="ts">
    import type { Snippet } from 'svelte';

    let { children, id, accent = false, enabled = true, onclick }: {
        children: Snippet, id?: string, accent?: boolean, enabled?: boolean, onclick: () => void } = $props();
</script>

<button {id} disabled={!enabled} {onclick}
        class="su-bezel flex h-6 items-center justify-center gap-1 px-4 whitespace-nowrap disabled:text-disabled
               {accent ? 'su-fill-accent active:su-fill-accent-down text-accent-text' : 'su-fill active:su-fill-down'}">{@render children()}</button>
