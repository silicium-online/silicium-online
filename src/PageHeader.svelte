<!-- The row at the top of the page. The left part belongs to the sidebar and is as wide. It contains the button of the sidebar
     and, if there are icons and menus, a burger button that switches between both (see AppearancePrefs.svelte). -->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import SuBarGroup from './sulfur/SuBarGroup.svelte';
    import SuBarButton from './sulfur/SuBarButton.svelte';
    import { layout } from './layout.svelte';
    import { preferences } from './preferences.svelte';
    import { running } from './running.svelte';

    let { menu, toolbar }: { menu: Snippet, toolbar: Snippet } = $props();

    const controls = $derived(preferences.appearance.controls);
    const showsMenu = $derived(controls === 'menus' || controls === 'combined' && layout.showsMenu);
</script>

<header class="bg-toolbar border-toolbar-border z-20 flex min-h-11.5 border-b">
    <!-- Belongs to the sidebar. On a phone, the sidebar is located below the header, and the row isn't divided. -->
    <div class="flex shrink-0 items-center gap-1 py-2 pl-2 {layout.showSidebar ? 'sm:bg-surface sm:border-surface-border sm:w-64 sm:border-r' : ''}">
        <SuBarGroup>
            {#if layout.isPhone && running.isVisible}
                <SuBarButton symbol="house" text="Back to the Hub" onclick={() => layout.showHub()} />
            {:else}
                <SuBarButton symbol="sidebar-simple" text="Sidebar" onclick={() => layout.toggleSidebar()} />
            {/if}
        </SuBarGroup>
        {#if controls === 'combined'}
            <SuBarGroup><SuBarButton symbol="list" text={showsMenu ? 'Show Icons' : 'Show Menus'} onclick={() => layout.showsMenu = !showsMenu} /></SuBarGroup>
        {/if}
    </div>
    <div class="flex min-w-0 flex-1 items-center py-2 pr-2 {layout.showSidebar ? 'pl-1 sm:pl-2' : 'pl-1'}">
        {#if showsMenu}
            {@render menu()}
        {:else}
            <div class="@container min-w-0 flex-1">{@render toolbar()}</div>
        {/if}
    </div>
</header>
