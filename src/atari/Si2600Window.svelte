<!-- The window of Si2600 (see Si2600Window.qml) -->
<script lang="ts">
    import { onMount } from 'svelte';
    import { fade } from 'svelte/transition';
    import { router } from '../router.svelte';
    import { running, type Opened } from '../running.svelte';
    import SuDialog from '../sulfur/SuDialog.svelte';
    import { actions as hub } from '../hub/HubActions.svelte';
    import { audio } from '../emulator/audio.svelte';
    import SiTouchJoystick from '../emulator/SiTouchJoystick.svelte';
    import SiRetroShell from '../emulator/SiRetroShell.svelte';
    import SiWindow from '../emulator/SiWindow.svelte';
    import Si2600Menu from './Si2600Menu.svelte';
    import Si2600Toolbar from './Si2600Toolbar.svelte';
    import Si2600Statusbar from './Si2600Statusbar.svelte';
    import Si2600Canvas from './Si2600Canvas.svelte';
    import Si2600DropOverlay from './Si2600DropOverlay.svelte';
    import Si2600ConfigWindow from './config/Si2600ConfigWindow.svelte';
    import { Atari } from './atari.svelte';
    import { Actions } from './Si2600Actions.svelte';
    import { provideAtari } from './context';
    import help from '../assets/help.png';
    import icon from '../assets/app-tiara.png';

    const atari = new Atari();
    const actions = new Actions(atari);
    provideAtari({ atari, actions });

    // The window is invisible while the user visits the hub or another machine. Its dialogs are not, because it may have to be closed from there.
    let { opened, visible }: { opened: Opened, visible: boolean } = $props();
    const { machine, snapshot } = $derived(opened);

    onMount(() => {
        actions.updateFullscreen();
        opened.emulator = actions;
        atari.shell.onquit = () => { if (machine) void running.powerOff(machine); };
    });

    // The address in the browser must be right while the user answers a question
    $effect(() => { if (actions.request) router.stay(); });

    const dialogOpen = $derived(!!actions.request || !!atari.error || actions.showAbout || actions.showSettings || hub.showSettings);
    $effect(() => { atari.ignoresPads = dialogOpen; });

    function onkey(e: KeyboardEvent, down: boolean) {

        if (!visible) return;
        audio.unblock();

        // The user edits a name in the sidebar, answers a question, or enters a command
        if (dialogOpen || atari.shell.isOpen || (e.target as Element).closest?.('aside, dialog')) return;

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

<svelte:window onkeydown={(e) => onkey(e, true)} onkeyup={(e) => onkey(e, false)} {onbeforeunload}
               onblur={() => atari.releaseKeys()} onpointerup={() => { if (visible) audio.unblock(); }} />
<svelte:document onfullscreenchange={() => actions.updateFullscreen()} />

<div class={visible ? 'contents' : 'hidden'}>
    <SiWindow {opened} {actions}>
        {#snippet menu()}<Si2600Menu />{/snippet}
        {#snippet toolbar()}<Si2600Toolbar />{/snippet}
        {#snippet statusBar()}<Si2600Statusbar />{/snippet}
        {#snippet input(width, height)}
            {#if visible && atari.poweredOn && !atari.shell.isOpen && atari.ports.includes('touch')}
                <SiTouchJoystick {width} {height} onmove={(x, y) => atari.moveStick(x, y)} onfire={(down) => atari.pressFire(down)}
                                 onturn={atari.touchesPaddle ? (dx) => atari.turnStick(dx) : undefined} />
            {/if}
        {/snippet}
        <Si2600Canvas {machine} {snapshot} />
        {#if !atari.poweredOn && !atari.showsNoise}<div class="absolute inset-0 bg-black"></div>{/if}
        {#if visible && atari.shell.isOpen}<SiRetroShell shell={atari.shell} enabled={!dialogOpen} />{/if}
        {#if visible}<Si2600DropOverlay />{/if}
        {#if atari.saving}
            <div class="text-huge absolute inset-0 z-30 flex items-center justify-center bg-black/80 font-bold text-white" transition:fade={{ duration: 200 }}>Saving...</div>
        {/if}
    </SiWindow>
</div>

{#if actions.showSettings}
    <Si2600ConfigWindow />
{/if}

{#if atari.error}
    <SuDialog title="Something went wrong" text={atari.error} image={help} onclose={() => atari.error = ''} />
{:else if actions.request}
    <SuDialog title={actions.request.title} text={(visible ? '' : `${machine?.manifest.name} is about to be closed. `) + actions.request.text} image={help} okLabel={actions.request.okLabel} otherLabel={actions.request.otherLabel} cancelable
              onaccept={actions.request.accept} onother={actions.request.other} onclose={() => actions.request = null} />
{:else if actions.showAbout}
    <SuDialog title="Silicium Online" text={'An early version.\n\nCopyright (C) Dirk W. Hoffmann'} image={icon} onclose={() => actions.showAbout = false} />
{/if}
