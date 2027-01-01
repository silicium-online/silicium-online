<!-- The menus and the toolbar at the top of the page. They have a row of their own or, in compact mode, share a single row.
     In this case, a burger button switches between both (see SiChrome.qml). The left part of the toolbar belongs to the
     sidebar and is as wide. It contains the buttons for the info view and the general settings. -->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import SuBarGroup from './sulfur/SuBarGroup.svelte';
    import SuBarButton from './sulfur/SuBarButton.svelte';
    import SuBarSpacer from './sulfur/SuBarSpacer.svelte';
    import { actions } from './hub/HubActions.svelte';
    import { layout } from './layout.svelte';
    import { preferences } from './preferences.svelte';
    import { running } from './running.svelte';

    let { menu, toolbar, buttons, showToolbar = true }: {
        menu: Snippet, toolbar: Snippet, buttons?: Snippet,         // The buttons are always shown in the top right corner
        showToolbar?: boolean                                       // If not set, the header is hidden as a whole
    } = $props();

    const compact = $derived(preferences.appearance.controls === 'compact');
</script>

{#if showToolbar}
    <header class="bg-toolbar border-toolbar-border z-20 border-b">
        {#if !compact}
            <div class="flex small:pt-1 items-start gap-1 px-2 pt-1.5">
                <div class="min-w-0 flex-1">{@render menu()}</div>
                {@render buttons?.()}
            </div>
        {/if}
        <div class="flex {compact ? 'min-h-8' : 'small:mt-0 -mt-0.5'}">
            <!-- Belongs to the sidebar. On a phone, the sidebar is located below the header, and the row isn't divided. -->
            <div class="flex shrink-0 items-center py-1 pl-2 {layout.showSidebar ? 'sm:w-64 sm:pr-2' : ''}">
                <SuBarGroup>
                    {#if layout.isPhone && running.isVisible}
                        <SuBarButton symbol="house" text="Back to the Hub" onclick={() => layout.showHub()} />
                    {:else}
                        <SuBarButton symbol="sidebar-simple" text="Sidebar" onclick={() => layout.toggleSidebar()} />
                    {/if}
                </SuBarGroup>
                {#if layout.showSidebar}
                    <div class="small:ml-0 small:gap-0 ml-1 flex flex-1 justify-between gap-1">
                        <SuBarGroup><SuBarButton symbol="info" text="Info" enabled={actions.canShowInfo} checked={actions.showInfo && actions.canShowInfo}
                                                 onclick={() => actions.showInfo = !actions.showInfo} /></SuBarGroup>
                        <SuBarGroup><SuBarButton symbol="gear" text="Settings" onclick={() => actions.showSettings = true} /></SuBarGroup>
                    </div>
                {/if}
            </div>
            <div class="flex min-w-0 small:gap-0 flex-1 items-center gap-1 py-1 pr-2 {layout.showSidebar ? 'pl-1 sm:pl-2' : 'pl-1'}">
                {#if compact}
                    <SuBarGroup><SuBarButton symbol="list" text={layout.showsMenu ? 'Show Toolbar' : 'Show Menu'} onclick={() => layout.showsMenu = !layout.showsMenu} /></SuBarGroup>
                    <SuBarSpacer />
                {/if}
                {#if compact && layout.showsMenu}
                    <!-- As high as the buttons, so the toolbar keeps its height -->
                    <div class="min-w-0 flex-1 [--menu-height:--spacing(6)]">{@render menu()}</div>
                {:else}
                    <div class="@container min-w-0 flex-1">{@render toolbar()}</div>
                {/if}
                {#if compact}{@render buttons?.()}{/if}
            </div>
        </div>
    </header>
{/if}
