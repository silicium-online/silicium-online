<!-- The frame of all emulator windows: menu row, toolbar, screen, and status bar -->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import SuCommandBar from '../sulfur/SuCommandBar.svelte';
    import { preferences } from '../preferences.svelte';

    let { menu, toolbar, statusBar, children, showToolbar = true, showStatusBar = true }: {
        menu: Snippet, toolbar: Snippet, statusBar: Snippet, children: Snippet, showToolbar?: boolean, showStatusBar?: boolean
    } = $props();
</script>

<div class="flex h-full flex-col">
    <SuCommandBar {menu} {toolbar} {showToolbar} compact={preferences.appearance.controls === 'compact'} />
    <main class="relative min-h-0 flex-1 overflow-hidden">{@render children()}</main>
    {#if showStatusBar}
        <footer class="bg-toolbar border-toolbar-border z-20 border-t">{@render statusBar()}</footer>
    {/if}
</div>
