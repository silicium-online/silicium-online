<!-- The frame of all emulator windows: menus and toolbar, screen, virtual keyboard or joystick, and status bar. The sidebar is a part of the page. -->
<script lang="ts">
    import type { ComponentProps, Snippet } from 'svelte';
    import PageHeader from '../PageHeader.svelte';
    import BarToggles from '../BarToggles.svelte';

    let { menu, toolbar, statusBar, input, children, actions }: {
        menu: Snippet, toolbar: Snippet, statusBar: Snippet, children: Snippet,
        input?: Snippet<[width: number, height: number]>,        // Is told how much space there is
        actions: ComponentProps<typeof BarToggles>['actions'] & { showStatusBar: boolean }
    } = $props();

    let width = $state(0);
    let height = $state(0);
</script>

<PageHeader {menu} {toolbar} showToolbar={actions.showToolbar}>
    {#snippet buttons()}<BarToggles {actions} />{/snippet}
</PageHeader>
<div class="page-content flex flex-col {actions.showToolbar ? '' : 'page-content-tall'}">
    <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden" bind:clientWidth={width} bind:clientHeight={height}>
        <main class="relative min-h-0 flex-1 overflow-hidden">{@render children()}</main>
        {@render input?.(width, height)}
        {#if !actions.showToolbar}<BarToggles {actions} floating />{/if}
    </div>
    {#if actions.showStatusBar}
        <footer class="bg-toolbar border-toolbar-border z-20 border-t">{@render statusBar()}</footer>
    {/if}
</div>
