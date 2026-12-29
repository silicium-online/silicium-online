<!-- The window of Si2600 (see Si2600Window.qml) -->
<script lang="ts">
    import { onMount } from 'svelte';
    import { fade } from 'svelte/transition';
    import { router } from '../router.svelte';
    import type { Machine } from '../hub/library.svelte';
    import type { Snapshot } from '../hub/rvm';
    import SuDialog from '../sulfur/SuDialog.svelte';
    import { audio } from '../emulator/audio.svelte';
    import SiWindow from '../emulator/SiWindow.svelte';
    import Si2600Menu from './Si2600Menu.svelte';
    import Si2600Toolbar from './Si2600Toolbar.svelte';
    import Si2600Statusbar from './Si2600Statusbar.svelte';
    import Si2600Canvas from './Si2600Canvas.svelte';
    import Si2600DropOverlay from './Si2600DropOverlay.svelte';
    import Si2600ConfigWindow from './config/Si2600ConfigWindow.svelte';
    import { atari } from './atari.svelte';
    import { actions } from './Si2600Actions.svelte';
    import help from '../assets/help.png';
    import icon from '../assets/app-tiara.png';

    let { machine, snapshot }: { machine?: Machine, snapshot?: Snapshot } = $props();

    // Save the changes before the machine is closed, or ask before changes are lost
    onMount(() => {
        actions.showSettings = false;
        actions.request = null;
        actions.updateFullscreen();
        atari.error = '';
        router.guard = (proceed) => actions.mayClose(proceed);
        return () => router.guard = undefined;
    });

    const dialogOpen = $derived(!!actions.request || !!atari.error || actions.showAbout || actions.showSettings);

    function onkey(e: KeyboardEvent, down: boolean) {

        audio.unblock();
        if (dialogOpen) return;

        // Leave the shortcuts of the browser alone, such as Command+R
        if (down && (e.metaKey || e.ctrlKey && !e.altKey)) return;

        if (e.repeat) { if (atari.poweredOn) e.preventDefault(); return; }
        if (atari.key(e, down)) e.preventDefault();

        // macOS doesn't report the release of keys pressed together with Command
        if (!down && e.code.startsWith('Meta')) atari.releaseKeys();
    }

    // Nothing can be saved while the browser closes the page
    function onbeforeunload(e: BeforeUnloadEvent) {
        if (atari.isModified) e.preventDefault();
    }
</script>

<svelte:head><title>{machine ? `${machine.manifest.name} - ` : ''}Silicium Online</title></svelte:head>
<svelte:window onkeydown={(e) => onkey(e, true)} onkeyup={(e) => onkey(e, false)} {onbeforeunload}
               onblur={() => atari.releaseKeys()} onpointerup={() => audio.unblock()} />
<svelte:document onfullscreenchange={() => actions.updateFullscreen()} />

<SiWindow showToolbar={actions.showToolbar} showStatusBar={actions.showStatusBar}>
    {#snippet menu()}<Si2600Menu />{/snippet}
    {#snippet toolbar()}<Si2600Toolbar />{/snippet}
    {#snippet statusBar()}<Si2600Statusbar />{/snippet}
    <Si2600Canvas {machine} {snapshot} />
    {#if !atari.poweredOn && !atari.showsNoise}<div class="absolute inset-0 bg-black"></div>{/if}
    <Si2600DropOverlay />
    {#if atari.saving}
        <div class="text-huge absolute inset-0 z-30 flex items-center justify-center bg-black/80 font-bold text-white" transition:fade={{ duration: 200 }}>Saving...</div>
    {/if}
</SiWindow>

{#if actions.showSettings}
    <Si2600ConfigWindow />
{/if}

{#if atari.error}
    <SuDialog title="Something went wrong" text={atari.error} image={help} onclose={() => atari.error = ''} />
{:else if actions.request}
    <SuDialog title={actions.request.title} text={actions.request.text} image={help} okLabel={actions.request.okLabel} otherLabel={actions.request.otherLabel} cancelable
              onaccept={actions.request.accept} onother={actions.request.other} onclose={() => actions.request = null} />
{:else if actions.showAbout}
    <SuDialog title="Silicium Online" text={'An early version.\n\nCopyright (C) Dirk W. Hoffmann'} image={icon} onclose={() => actions.showAbout = false} />
{/if}
