<!-- The row at the top of the page. The left part belongs to the sidebar and is as wide. It contains the buttons for the
     info view and the general settings. The right part shows the icons, the menus, or a burger button that switches
     between both (see AppearancePrefs.svelte). -->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import SuBarGroup from './sulfur/SuBarGroup.svelte';
    import SuBarButton from './sulfur/SuBarButton.svelte';
    import { actions } from './hub/HubActions.svelte';
    import { layout } from './layout.svelte';
    import { preferences } from './preferences.svelte';
    import { running } from './running.svelte';

    let { menu, toolbar, buttons, showToolbar = true }: {
        menu: Snippet, toolbar: Snippet, buttons?: Snippet,         // The buttons are always shown on the very right
        showToolbar?: boolean                                       // If not set, the row is hidden as a whole
    } = $props();

    const controls = $derived(preferences.appearance.controls);
    const showsMenu = $derived(controls === 'menus' || controls === 'combined' && layout.showsMenu);
</script>

{#if showToolbar}
    <header class="bg-toolbar border-toolbar-border z-20 flex min-h-11.5 border-b">
        <!-- Belongs to the sidebar. On a phone, the sidebar is located below the header, and the row isn't divided. -->
        <div class="flex shrink-0 items-center py-2 pl-2 {layout.showSidebar ? 'sm:w-64' : ''}">
            <SuBarGroup>
                {#if layout.isPhone && running.isVisible}
                    <SuBarButton symbol="house" text="Back to the Hub" onclick={() => layout.showHub()} />
                {:else}
                    <SuBarButton symbol="sidebar-simple" text="Sidebar" onclick={() => layout.toggleSidebar()} />
                {/if}
            </SuBarGroup>
            {#if layout.showSidebar}
                <div class="ml-1 flex gap-1">
                    <SuBarGroup><SuBarButton symbol="info" text="Info" enabled={actions.canShowInfo} checked={actions.showInfo && actions.canShowInfo}
                                             onclick={() => actions.showInfo = !actions.showInfo} /></SuBarGroup>
                    <SuBarGroup><SuBarButton symbol="gear" text="Settings" onclick={() => actions.showSettings = true} /></SuBarGroup>
                </div>
            {/if}
        </div>
        <div class="flex min-w-0 flex-1 items-center gap-1 py-2 pr-2 {layout.showSidebar ? 'pl-1 sm:pl-2' : 'pl-1'}">
            {#if controls === 'combined'}
                <SuBarGroup><SuBarButton symbol="list" text={showsMenu ? 'Show Icons' : 'Show Menus'} onclick={() => layout.showsMenu = !showsMenu} /></SuBarGroup>
            {/if}
            {#if showsMenu}
                <div class="min-w-0 flex-1">{@render menu()}</div>
            {:else}
                <div class="@container min-w-0 flex-1">{@render toolbar()}</div>
            {/if}
            {@render buttons?.()}
        </div>
    </header>
{/if}
