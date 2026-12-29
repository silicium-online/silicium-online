<!-- The frame of all emulator windows: menu row, toolbar, screen, and status bar -->
<script lang="ts">
    import type { Snippet } from 'svelte';

    let { menu, toolbar, statusBar, children, showToolbar = true, showStatusBar = true }: {
        menu: Snippet, toolbar: Snippet, statusBar: Snippet, children: Snippet, showToolbar?: boolean, showStatusBar?: boolean
    } = $props();
</script>

<div class="flex h-full flex-col">
    <header class="bg-toolbar border-toolbar-border z-20 flex flex-col gap-1 border-b p-2">
        {@render menu()}
        {#if showToolbar}{@render toolbar()}{/if}
    </header>
    <main class="relative min-h-0 flex-1 overflow-hidden">{@render children()}</main>
    {#if showStatusBar}
        <footer class="bg-toolbar border-toolbar-border z-20 border-t">{@render statusBar()}</footer>
    {/if}
</div>
