<!-- The frame of all emulator windows: menu row, toolbar, screen, virtual keyboard or joystick, and status bar. The sidebar is a part of the page. -->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import SuCommandBar from '../sulfur/SuCommandBar.svelte';
    import { preferences } from '../preferences.svelte';

    let { menu, toolbar, statusBar, input, children, showToolbar = true, showStatusBar = true }: {
        menu: Snippet, toolbar: Snippet, statusBar: Snippet, children: Snippet,
        input?: Snippet<[width: number, height: number]>,        // Is told how much space there is
        showToolbar?: boolean, showStatusBar?: boolean
    } = $props();

    let width = $state(0);
    let height = $state(0);
</script>

<SuCommandBar {menu} {toolbar} {showToolbar} compact={preferences.appearance.controls === 'compact'} />
<div class="page-content flex flex-col">
    <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden" bind:clientWidth={width} bind:clientHeight={height}>
        <main class="relative min-h-0 flex-1 overflow-hidden">{@render children()}</main>
        {@render input?.(width, height)}
    </div>
    {#if showStatusBar}
        <footer class="bg-toolbar border-toolbar-border z-20 border-t">{@render statusBar()}</footer>
    {/if}
</div>
