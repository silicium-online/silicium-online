<!-- The menus, the toolbar, and the content of the hub (see HubWindow.qml). The sidebar is a part of the page. -->
<script lang="ts">
    import { untrack } from 'svelte';
    import { fade } from 'svelte/transition';
    import SuBarGroup from '../sulfur/SuBarGroup.svelte';
    import SuBarButton from '../sulfur/SuBarButton.svelte';
    import HubDamaged from './HubDamaged.svelte';
    import HubMenu from './HubMenu.svelte';
    import HubPreview from './HubPreview.svelte';
    import HubSplash from './HubSplash.svelte';
    import HubStatusbar from './HubStatusbar.svelte';
    import OnboardingView from './onboarding/OnboardingView.svelte';
    import PageHeader from '../PageHeader.svelte';
    import BarToggles from '../BarToggles.svelte';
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

<PageHeader showToolbar={actions.showToolbar}>
    {#snippet menu()}<HubMenu />{/snippet}
    {#snippet toolbar()}
        <div class="flex gap-1">
            <SuBarGroup><SuBarButton symbol="gear" text="Settings" onclick={() => actions.showSettings = true} /></SuBarGroup>
            <SuBarGroup><SuBarButton symbol="plus" text="New Virtual Machine" checked={actions.showAssistant} onclick={() => actions.toggleAssistant()} /></SuBarGroup>
            <SuBarGroup><SuBarButton symbol="folder-open" text="New from File" onclick={() => actions.chooseMedia()} /></SuBarGroup>
            <SuBarGroup><SuBarButton symbol="info" text="Info" enabled={actions.canShowInfo} checked={actions.showInfo && actions.canShowInfo}
                                     onclick={() => actions.showInfo = !actions.showInfo} /></SuBarGroup>
        </div>
    {/snippet}
    {#snippet buttons()}<BarToggles {actions} />{/snippet}
</PageHeader>
<div class="page-content flex flex-col">
    <main class="relative min-h-0 flex-1 overflow-hidden bg-cover bg-center" style:background-image="url({background})">
        {#if actions.showAssistant}
            <OnboardingView />
        {:else if library.current?.damage}
            <HubDamaged machine={library.current} />
        {:else if library.current}
            {#key library.selected}<HubPreview machine={library.current} snapshot={library.currentSnapshot} />{/key}
        {:else}
            <HubSplash />
        {/if}
        {#if !actions.showToolbar}<BarToggles {actions} floating />{/if}
        {#if dragging || actions.busy}
            <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/80 text-white" transition:fade={{ duration: 200 }}>
                <img src={drop35} alt="" class="size-20 invert">
                <span class="text-huge font-bold">{actions.busy || 'Drop to Open'}</span>
            </div>
        {/if}
    </main>
    {#if actions.showStatusBar}
        <footer class="bg-toolbar border-toolbar-border z-20 border-t"><HubStatusbar /></footer>
    {/if}
</div>
