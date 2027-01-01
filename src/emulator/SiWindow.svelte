<!-- The frame of all emulator windows: menus and toolbar, screen, virtual keyboard or joystick, and status bar. The sidebar is a part of the page. -->
<script lang="ts">
    import type { ComponentProps, Snippet } from 'svelte';
    import PageHeader from '../PageHeader.svelte';
    import BarToggles from '../BarToggles.svelte';
    import SiKeyHint from './SiKeyHint.svelte';
    import SiRetroShell from './SiRetroShell.svelte';
    import { keyHint } from './key-hint.svelte';
    import type { RetroShell } from './retro-shell.svelte';
    import HubInfo from '../hub/HubInfo.svelte';
    import { actions as hub } from '../hub/HubActions.svelte';
    import { library } from '../hub/library.svelte';
    import { layout } from '../layout.svelte';
    import { running, type Opened } from '../running.svelte';
    import SiGrid from './inspector/SiGrid.svelte';
    import SiInspectorToolbar from './inspector/SiInspectorToolbar.svelte';
    import type { InspectorProps } from './inspector/panels';

    let { opened, menu, toolbar, statusBar, input, inspector, children, overlays, shell, dialogOpen, actions }: {
        opened: Opened,
        menu: Snippet, toolbar: Snippet, statusBar: Snippet, children: Snippet,
        input?: Snippet<[width: number, height: number]>,        // Is told how much space there is
        inspector?: InspectorProps,                              // Undefined if it is closed
        overlays: Snippet,                                       // Is shown on top of the screen and the inspector
        shell: RetroShell, dialogOpen: boolean,
        actions: ComponentProps<typeof BarToggles>['actions'] & { showStatusBar: boolean }
    } = $props();

    let width = $state(0);
    let height = $state(0);

    // The hint belongs to the machine on the screen
    const isShown = $derived(opened === running.visible);
    $effect(() => { if (isShown) return () => keyHint.clear(); });

    // The info view is closed with a button above the sidebar. The machine is replaced in the library if it is saved.
    const showsInfo = $derived(hub.showInfo && layout.showSidebar && isShown && !!opened.machine);
    const showsShell = $derived(shell.isOpen && isShown);
    const isCovered = $derived(showsInfo || showsShell);

    // A click on the screen gives the keys back to the machine
    function leaveInspector() {
        const focused = document.activeElement;
        if (focused instanceof HTMLElement && focused.closest('[data-inspector]')) focused.blur();
    }

    const machine = $derived(opened.machine && (library.find(opened.machine.key) ?? opened.machine));
</script>

<PageHeader {menu} {toolbar} showToolbar={actions.showToolbar}>
    {#snippet buttons()}<BarToggles {actions} />{/snippet}
</PageHeader>
<div class="page-content flex flex-col">
    <div class="relative isolate flex min-h-0 flex-1 flex-col overflow-hidden">
        <div class="isolate flex min-h-0 flex-1 flex-col">
            {#if inspector}<SiInspectorToolbar {...inspector} />{/if}
            <SiGrid {inspector}>
                <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden {inspector ? 'bg-background' : ''}" bind:clientWidth={width} bind:clientHeight={height} onpointerdowncapture={leaveInspector}>
                    <!-- As a part of the inspector, the screen has the same margins as the panels -->
                    <main class="relative min-h-0 flex-1 overflow-hidden {inspector ? 'mx-2 mb-2 rounded-su' : ''}">
                        {@render children()}
                        {#if isShown}<SiKeyHint />{/if}
                    </main>
                    {@render input?.(width, height)}
                    {#if !actions.showToolbar && !isCovered}<BarToggles {actions} floating />{/if}
                </div>
            </SiGrid>
        </div>
        <!-- The console and the info view cover everything between the toolbar and the status bar, including the inspector -->
        {#if showsShell}<SiRetroShell {shell} enabled={!dialogOpen} />{/if}
        {#if showsInfo && machine}<HubInfo {machine} fills />{/if}
        {#if !actions.showToolbar && isCovered}<BarToggles {actions} floating />{/if}
        {@render overlays()}
    </div>
    {#if actions.showStatusBar}
        <footer class="bg-toolbar border-toolbar-border z-20 border-t">{@render statusBar()}</footer>
    {/if}
</div>
