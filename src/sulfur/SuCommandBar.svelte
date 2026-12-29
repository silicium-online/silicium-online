<!-- The menu bar and the toolbar of a window. They have a row of their own or, in compact mode, share a single row.
     In this case, a burger button switches between both (see SiChrome.qml and HubIconBar.qml). -->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import SuBarGroup from './SuBarGroup.svelte';
    import SuBarButton from './SuBarButton.svelte';

    let { menu, toolbar, showToolbar = true, compact = false, menuSelected = $bindable(true) }: {
        menu: Snippet, toolbar: Snippet, showToolbar?: boolean, compact?: boolean,
        menuSelected?: boolean                          // Selects what is shown in the shared row
    } = $props();
</script>

<header class="bg-toolbar border-toolbar-border z-20 flex flex-col gap-1 border-b p-2">
    {#if compact && showToolbar}
        <div class="flex min-h-7.5 items-center gap-1">
            <SuBarGroup><SuBarButton symbol="list" text={menuSelected ? 'Show Toolbar' : 'Show Menu'} onclick={() => menuSelected = !menuSelected} /></SuBarGroup>
            <div class="@container min-w-0 flex-1">{#if menuSelected}{@render menu()}{:else}{@render toolbar()}{/if}</div>
        </div>
    {:else}
        {@render menu()}
        {#if showToolbar}<div class="@container">{@render toolbar()}</div>{/if}
    {/if}
</header>
