<!-- The window of SiC64 (see SiC64Window.qml) -->
<script lang="ts">
    import { onMount } from 'svelte';
    import { router } from '../router.svelte';
    import type { Machine } from '../hub/library.svelte';
    import SuDialog from '../sulfur/SuDialog.svelte';
    import { audio } from '../emulator/audio.svelte';
    import SiWindow from '../emulator/SiWindow.svelte';
    import SiC64Menu from './SiC64Menu.svelte';
    import SiC64Toolbar from './SiC64Toolbar.svelte';
    import SiC64Statusbar from './SiC64Statusbar.svelte';
    import SiC64Canvas from './SiC64Canvas.svelte';
    import SiC64DropOverlay from './SiC64DropOverlay.svelte';
    import { c64 } from './c64.svelte';
    import { actions } from './SiC64Actions.svelte';
    import help from '../assets/help.png';
    import icon from '../assets/app-vc.png';

    let { machine }: { machine?: Machine } = $props();

    // Ask before changes are lost
    onMount(() => {
        actions.request = null;
        actions.updateFullscreen();
        c64.error = '';
        router.guard = (proceed) => actions.mayClose(proceed);
        return () => router.guard = undefined;
    });

    const dialogOpen = $derived(!!actions.request || !!c64.error || actions.showAbout);

    function onkey(e: KeyboardEvent, down: boolean) {

        audio.unblock();
        if (dialogOpen) return;

        // Leave the shortcuts of the browser alone, such as Command+R
        if (down && (e.metaKey || e.ctrlKey && !e.altKey)) return;

        if (e.repeat) { if (c64.poweredOn) e.preventDefault(); return; }
        if (c64.key(e, down)) e.preventDefault();

        // macOS doesn't report the release of keys pressed together with Command
        if (!down && e.code.startsWith('Meta')) c64.releaseKeys();
    }

    // Nothing can be saved while the browser closes the page
    function onbeforeunload(e: BeforeUnloadEvent) {
        if (c64.modified.length > 0) e.preventDefault();
    }
</script>

<svelte:head><title>{machine ? `${machine.manifest.name} - ` : ''}Silicium Online</title></svelte:head>
<svelte:window onkeydown={(e) => onkey(e, true)} onkeyup={(e) => onkey(e, false)} {onbeforeunload}
               onblur={() => c64.releaseKeys()} onpointerup={() => audio.unblock()} />
<svelte:document onfullscreenchange={() => actions.updateFullscreen()} />

<SiWindow showToolbar={actions.showToolbar} showStatusBar={actions.showStatusBar}>
    {#snippet menu()}<SiC64Menu />{/snippet}
    {#snippet toolbar()}<SiC64Toolbar />{/snippet}
    {#snippet statusBar()}<SiC64Statusbar />{/snippet}
    <SiC64Canvas {machine} />
    {#if !c64.poweredOn && !c64.showsNoise}<div class="absolute inset-0 bg-black"></div>{/if}
    <SiC64DropOverlay />
</SiWindow>

{#if c64.error}
    <SuDialog title="Something went wrong" text={c64.error} image={help} onclose={() => c64.error = ''} />
{:else if actions.request}
    <SuDialog title={actions.request.title} text={actions.request.text} image={help} okLabel={actions.request.okLabel} cancelable
              onaccept={actions.request.accept} onclose={() => actions.request = null} />
{:else if actions.showAbout}
    <SuDialog title="Silicium Online" text={'An early version.\n\nCopyright (C) Dirk W. Hoffmann'} image={icon} onclose={() => actions.showAbout = false} />
{/if}
