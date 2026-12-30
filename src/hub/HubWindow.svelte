<!-- The menus, the toolbar, and the content of the hub (see HubWindow.qml). The sidebar is a part of the page. -->
<script lang="ts">
    import { untrack } from 'svelte';
    import { fade } from 'svelte/transition';
    import SuBarGroup from '../sulfur/SuBarGroup.svelte';
    import SuBarButton from '../sulfur/SuBarButton.svelte';
    import SuCommandBar from '../sulfur/SuCommandBar.svelte';
    import HubMenu from './HubMenu.svelte';
    import HubPreview from './HubPreview.svelte';
    import HubSplash from './HubSplash.svelte';
    import OnboardingView from './onboarding/OnboardingView.svelte';
    import { layout } from '../layout.svelte';
    import { preferences } from '../preferences.svelte';
    import { library } from './library.svelte';
    import { actions } from './HubActions.svelte';
    import { droppedItems } from './transfer';
    import background from '../assets/background.jpg';
    import drop35 from '../assets/drop-35.png';

    let dragging = $state(false);

    // Selecting a machine closes the assistant
    $effect(() => {
        library.selected;
        untrack(() => actions.showAssistant = false);
    });

    function ondragover(e: DragEvent) {
        if (!e.dataTransfer?.types.includes('Files')) return;
        e.preventDefault();
        dragging = !actions.showSettings;
    }

    function ondrop(e: DragEvent) {
        e.preventDefault();                     // Otherwise, the browser opens the file
        if (!dragging) return;
        dragging = false;
        actions.open(droppedItems(e.dataTransfer));
    }
</script>

<svelte:window {ondragover} {ondrop} ondragleave={(e) => { if (!e.relatedTarget) dragging = false; }} />

<SuCommandBar showToolbar={actions.showToolbar} compact={preferences.appearance.controls === 'compact'} bind:menuSelected={actions.menuSelected}>
    {#snippet menu()}<HubMenu />{/snippet}
    {#snippet toolbar()}
        <div class="flex gap-1">
            <SuBarGroup><SuBarButton symbol="sidebar-simple" text="Sidebar" onclick={() => layout.toggleSidebar()} /></SuBarGroup>
            <SuBarGroup><SuBarButton symbol="gear" text="Settings" onclick={() => actions.showSettings = true} /></SuBarGroup>
            <SuBarGroup><SuBarButton symbol="plus" text="New Virtual Machine" checked={actions.showAssistant} onclick={() => actions.toggleAssistant()} /></SuBarGroup>
        </div>
    {/snippet}
</SuCommandBar>
<main class="page-content relative overflow-hidden bg-cover bg-center" style:background-image="url({background})">
    {#if actions.showAssistant}
        <OnboardingView />
    {:else if library.current}
        {#key library.selected}<HubPreview machine={library.current} snapshot={library.currentSnapshot} />{/key}
    {:else}
        <HubSplash />
    {/if}
    {#if dragging || actions.busy}
        <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/80 text-white" transition:fade={{ duration: 200 }}>
            <img src={drop35} alt="" class="size-20 invert">
            <span class="text-huge font-bold">{actions.busy || 'Drop to Open'}</span>
        </div>
    {/if}
</main>
