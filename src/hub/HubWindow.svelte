<!-- The window of the hub (see HubWindow.qml) -->
<script lang="ts">
    import { untrack } from 'svelte';
    import { fade } from 'svelte/transition';
    import SuBarGroup from '../sulfur/SuBarGroup.svelte';
    import SuBarButton from '../sulfur/SuBarButton.svelte';
    import SuCommandBar from '../sulfur/SuCommandBar.svelte';
    import SuDialog from '../sulfur/SuDialog.svelte';
    import HubImpressum from './HubImpressum.svelte';
    import HubMenu from './HubMenu.svelte';
    import HubSidebar from './HubSidebar.svelte';
    import HubPreview from './HubPreview.svelte';
    import HubSplash from './HubSplash.svelte';
    import OnboardingView from './onboarding/OnboardingView.svelte';
    import PrefWindow from './settings/PrefWindow.svelte';
    import { preferences } from '../preferences.svelte';
    import { library } from './library.svelte';
    import { actions } from './HubActions.svelte';
    import { snapshotName } from './rvm';
    import { droppedItems } from './transfer';
    import background from '../assets/background.jpg';
    import help from '../assets/help.png';
    import icon from '../assets/app-si.png';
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

<svelte:head><title>Silicium Online</title></svelte:head>
<svelte:window {ondragover} {ondrop} ondragleave={(e) => { if (!e.relatedTarget) dragging = false; }} />

<div class="flex h-full flex-col">
    <SuCommandBar showToolbar={actions.showToolbar} compact={preferences.appearance.controls === 'compact'} bind:menuSelected={actions.menuSelected}>
        {#snippet menu()}<HubMenu />{/snippet}
        {#snippet toolbar()}
            <div class="flex gap-1">
                <SuBarGroup><SuBarButton symbol="sidebar-simple" text="Sidebar" onclick={() => actions.showSidebar = !actions.showSidebar} /></SuBarGroup>
                <SuBarGroup><SuBarButton symbol="gear" text="Settings" onclick={() => actions.showSettings = true} /></SuBarGroup>
                <SuBarGroup><SuBarButton symbol="plus" text="New Virtual Machine" checked={actions.showAssistant} onclick={() => actions.toggleAssistant()} /></SuBarGroup>
            </div>
        {/snippet}
    </SuCommandBar>
    <div class="flex min-h-0 flex-1 max-sm:flex-col">
        {#if actions.showSidebar}
            <aside class="border-surface-border w-64 shrink-0 border-r max-sm:h-2/5 max-sm:w-full max-sm:border-r-0 max-sm:border-b"><HubSidebar /></aside>
        {/if}
        <main class="relative min-w-0 flex-1 overflow-hidden bg-cover bg-center" style:background-image="url({background})">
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
    </div>
</div>

{#if actions.showSettings}
    <PrefWindow />
{/if}

{#if library.error}
    <SuDialog title="Something went wrong" text={library.error} image={help} onclose={() => library.error = ''} />
{:else if actions.deleting}
    <SuDialog title="Delete {actions.deleting.manifest.name}?" text="The machine, its disks, and its snapshots will be deleted. This can't be undone." image={help}
              okLabel="Delete" cancelable onaccept={library.remove.bind(library, actions.deleting)} onclose={() => actions.deleting = null} />
{:else if actions.deletingSnapshot}
    <SuDialog title="Delete {snapshotName(actions.deletingSnapshot.snapshot)}?" text="The snapshot will be deleted. This can't be undone." image={help}
              okLabel="Delete" cancelable onaccept={library.removeSnapshot.bind(library, actions.deletingSnapshot.machine, actions.deletingSnapshot.snapshot)}
              onclose={() => actions.deletingSnapshot = null} />
{:else if actions.showAbout}
    <SuDialog title="Silicium Online" text={'C64, Amiga, and Atari 2600 Virtual Machines\nAn early version.\n\nCopyright (C) Dirk W. Hoffmann'}
              image={icon} onclose={() => actions.showAbout = false} />
{:else if actions.showImpressum}
    <HubImpressum onclose={() => actions.showImpressum = false} />
{/if}
