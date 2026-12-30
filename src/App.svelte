<!-- Shows the sidebar and, next to it, the hub or one of the open machines. The others remain in the background. -->
<script lang="ts">
    import { untrack } from 'svelte';
    import { running } from './running.svelte';
    import { library } from './hub/library.svelte';
    import { layout } from './layout.svelte';
    import { actions as hub } from './hub/HubActions.svelte';
    import { droppedItems } from './hub/transfer';
    import HubWindow from './hub/HubWindow.svelte';
    import HubSidebar from './hub/HubSidebar.svelte';
    import HubDialogs from './hub/HubDialogs.svelte';
    import SiAmWindow from './amiga/SiAmWindow.svelte';
    import SiC64Window from './c64/SiC64Window.svelte';
    import Si2600Window from './atari/Si2600Window.svelte';

    const windows = { AMIGA: SiAmWindow, C64: SiC64Window, ATARI2600: Si2600Window };

    const { visible, isVisible } = $derived(running);

    // The machine may have been renamed in the meantime
    const machine = $derived(visible?.machine && (library.find(visible.machine.key) ?? visible.machine));

    // The emulator needs the keyboard, unless a name is being edited in the sidebar
    function returnFocus() {
        const element = document.activeElement;
        if (isVisible && element instanceof HTMLElement && !(element instanceof HTMLInputElement)) element.blur();
    }

    $effect(() => { if (isVisible) returnFocus(); });

    // The info view belongs to what is on the screen
    $effect(() => {
        visible;
        untrack(() => hub.showInfo = false);
    });

    // While the hub is visible, it handles all files itself. Otherwise, only the ones dropped onto the sidebar are meant for it.
    let dragging = $state(false);

    function ondragover(e: DragEvent) {
        if (isVisible && e.dataTransfer?.types.includes('Files')) dragging = true;
    }

    function ondragleave(e: DragEvent & { currentTarget: HTMLElement }) {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) dragging = false;
    }

    function ondrop(e: DragEvent) {
        if (!dragging) return;
        dragging = false;
        hub.open(droppedItems(e.dataTransfer));
    }
</script>

<svelte:head><title>{machine ? `${machine.manifest.name} - ` : ''}Silicium Online</title></svelte:head>

<!-- The rows and columns are defined in app.css -->
<div class="page">
    {#if running.showsHub}
        <HubWindow />
    {/if}
    {#each running.machines as opened (opened.id)}
        {const EmulatorWindow = $derived(windows[opened.platform])}
        <EmulatorWindow {opened} visible={opened === visible} />
    {/each}
    {#if layout.showSidebar}
        <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (only returns the focus) -->
        <aside {ondragover} {ondragleave} {ondrop} onclick={returnFocus}>
            <HubSidebar />
            {#if isVisible && (dragging || hub.busy)}
                <div class="text-large pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/80 p-4 text-center font-bold text-white">{hub.busy || 'Drop to Open'}</div>
            {/if}
        </aside>
    {/if}
</div>

<HubDialogs />
