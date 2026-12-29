<!-- The window of SiAmiga (see SiAmWindow.qml) -->
<script lang="ts">
    import { onMount } from 'svelte';
    import { router } from '../router.svelte';
    import type { Machine } from '../hub/library.svelte';
    import SuDialog from '../sulfur/SuDialog.svelte';
    import SiWindow from '../emulator/SiWindow.svelte';
    import SiAmMenu from './SiAmMenu.svelte';
    import SiAmToolbar from './SiAmToolbar.svelte';
    import SiAmStatusbar from './SiAmStatusbar.svelte';
    import SiAmCanvas from './SiAmCanvas.svelte';
    import SiAmStart from './SiAmStart.svelte';
    import SiAmDropOverlay from './SiAmDropOverlay.svelte';
    import { amiga } from './amiga.svelte';
    import { actions } from './SiAmActions.svelte';
    import help from '../assets/help.png';
    import icon from '../assets/app-va.png';

    let { machine }: { machine?: Machine } = $props();

    // Ask before unsaved disks are lost
    onMount(() => {
        actions.request = null;
        amiga.error = '';
        router.guard = (proceed) => actions.mayClose(proceed);
        return () => router.guard = undefined;
    });

    const dialogOpen = $derived(!!actions.request || !!amiga.error || actions.showAbout);

    function onkey(e: KeyboardEvent, down: boolean) {

        amiga.unblockAudio();
        if (dialogOpen) return;

        // Leave the shortcuts of the browser alone, such as Command+R
        if (e.metaKey && !e.code.startsWith('Meta')) return;

        if (e.repeat) { if (amiga.poweredOn) e.preventDefault(); return; }
        if (amiga.key(e.code, down)) e.preventDefault();

        // macOS doesn't report the release of keys pressed together with Command
        if (!down && e.code.startsWith('Meta')) amiga.releaseKeys();
    }

    // Warn if changes would be lost
    function onbeforeunload(e: BeforeUnloadEvent) {
        if (amiga.drives.some((drive) => drive.hasDisk && drive.modified)) e.preventDefault();
    }
</script>

<svelte:head><title>{machine ? `${machine.manifest.name} - ` : ''}Silicium Online</title></svelte:head>
<svelte:window onkeydown={(e) => onkey(e, true)} onkeyup={(e) => onkey(e, false)} {onbeforeunload}
               onblur={() => amiga.releaseKeys()} onpointerup={() => amiga.unblockAudio()} />
<svelte:document onfullscreenchange={() => actions.fullscreen = !!document.fullscreenElement} />

<SiWindow showToolbar={actions.showToolbar} showStatusBar={actions.showStatusBar}>
    {#snippet menu()}<SiAmMenu />{/snippet}
    {#snippet toolbar()}<SiAmToolbar />{/snippet}
    {#snippet statusBar()}<SiAmStatusbar />{/snippet}
    <SiAmCanvas {machine} />
    {#if !amiga.poweredOn}
        {#if machine}<div class="absolute inset-0 bg-black"></div>{:else}<SiAmStart />{/if}
    {/if}
    <SiAmDropOverlay />
</SiWindow>

{#if amiga.error}
    <SuDialog title="Something went wrong" text={amiga.error} image={help} onclose={() => amiga.error = ''} />
{:else if actions.request}
    <SuDialog title={actions.request.title} text={actions.request.text} image={help} okLabel={actions.request.okLabel} cancelable
              onaccept={actions.request.accept} onclose={() => actions.request = null} />
{:else if actions.showAbout}
    <SuDialog title="Silicium Online" text={'An early version.\n\nCopyright (C) Dirk W. Hoffmann'} image={icon} onclose={() => actions.showAbout = false} />
{/if}
