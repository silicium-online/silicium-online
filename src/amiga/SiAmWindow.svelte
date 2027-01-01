<!-- The window of SiAmiga (see SiAmWindow.qml) -->
<script lang="ts">
    import { onMount, untrack } from 'svelte';
    import { fade } from 'svelte/transition';
    import { router } from '../router.svelte';
    import { running, type Opened } from '../running.svelte';
    import SuDialog from '../sulfur/SuDialog.svelte';
    import { actions as hub } from '../hub/HubActions.svelte';
    import { audio } from '../emulator/audio.svelte';
    import SiTouchJoystick from '../emulator/SiTouchJoystick.svelte';
    import SiRetroShell from '../emulator/SiRetroShell.svelte';
    import SiWindow from '../emulator/SiWindow.svelte';
    import SiAmMenu from './SiAmMenu.svelte';
    import SiAmToolbar from './SiAmToolbar.svelte';
    import SiAmStatusbar from './SiAmStatusbar.svelte';
    import SiAmCanvas from './SiAmCanvas.svelte';
    import SiAmStart from './SiAmStart.svelte';
    import SiAmDropOverlay from './SiAmDropOverlay.svelte';
    import SiAmKeyboard from './keyboard/SiAmKeyboard.svelte';
    import SiAmConfigWindow from './config/SiAmConfigWindow.svelte';
    import SiAmRegistersPanel from './inspector/SiAmRegistersPanel.svelte';
    import SiAmProgramPanel from './inspector/SiAmProgramPanel.svelte';
    import SiAmTracePanel from './inspector/SiAmTracePanel.svelte';
    import SiAmGuardsPanel from './inspector/SiAmGuardsPanel.svelte';
    import SiAmMemoryPanel from './inspector/SiAmMemoryPanel.svelte';
    import SiAmCIAPanel from './inspector/SiAmCIAPanel.svelte';
    import SiAmAgnusPanel from './inspector/SiAmAgnusPanel.svelte';
    import SiAmDenisePanel from './inspector/SiAmDenisePanel.svelte';
    import SiAmColorsPanel from './inspector/SiAmColorsPanel.svelte';
    import SiAmSpritesPanel from './inspector/SiAmSpritesPanel.svelte';
    import SiAmPaulaPanel from './inspector/SiAmPaulaPanel.svelte';
    import SiAmCopperPanel from './inspector/SiAmCopperPanel.svelte';
    import SiAmBlitterPanel from './inspector/SiAmBlitterPanel.svelte';
    import SiAmControlPortsPanel from './inspector/SiAmControlPortsPanel.svelte';
    import SiAmSerialPortPanel from './inspector/SiAmSerialPortPanel.svelte';
    import SiAmEventsPanel from './inspector/SiAmEventsPanel.svelte';
    import SiAmLogicPanel from './inspector/SiAmLogicPanel.svelte';
    import SiAmXRayPanel from './inspector/SiAmXRayPanel.svelte';
    import type { InspectorProps } from '../emulator/inspector/panels';
    import { layout } from '../layout.svelte';
    import { preferences, type PanelName } from '../preferences.svelte';
    import { Amiga } from './amiga.svelte';
    import { Actions } from './SiAmActions.svelte';
    import { provideAmiga } from './context';
    import help from '../assets/help.png';
    import icon from '../assets/app-va.png';

    const amiga = new Amiga();
    const actions = new Actions(amiga);
    provideAmiga({ amiga, actions });

    // The window is invisible while the user visits the hub or another machine. Its dialogs are not, because it may have to be closed from there.
    let { opened, visible }: { opened: Opened, visible: boolean } = $props();
    const { machine, snapshot } = $derived(opened);

    onMount(() => {
        actions.updateFullscreen();
        opened.emulator = actions;
        amiga.shell.onquit = () => { if (machine) void running.powerOff(machine); };
    });

    // The address in the browser must be right while the user answers a question
    $effect(() => { if (actions.request) router.stay(); });

    const dialogOpen = $derived(!!actions.request || !!amiga.error || actions.showAbout || actions.showSettings || hub.showSettings);
    $effect(() => { amiga.ignoresPads = dialogOpen; });

    // The emulator only collects data while the inspector is open
    const showsInspector = $derived(actions.showInspector && amiga.loaded && !layout.isPhone);
    const panels: InspectorProps['panels'] = [
        { text: 'CPU (Registers)', value: 'registers' }, { text: 'CPU (Program)', value: 'cpu' },
        { text: 'Trace', value: 'trace' }, { text: 'Guards', value: 'breakpoints' }, { text: 'Memory', value: 'memory' },
        { text: 'CIA', value: 'cia' }, { text: 'Agnus', value: 'agnus' }, { text: 'Denise', value: 'denise' }, { text: 'Colors', value: 'colors' }, { text: 'Sprites', value: 'sprites' },
        { text: 'Paula', value: 'paula' }, { text: 'Copper', value: 'copper' }, { text: 'Blitter', value: 'blitter' }, { text: 'Control Ports', value: 'ports' }, { text: 'Serial Port', value: 'serial' },
        { text: 'Events', value: 'events' }, { text: 'Logic Analyzer', value: 'logic' }, { text: 'XRay', value: 'xray' }
    ];
    $effect(() => {
        if (!showsInspector) return;
        untrack(() => amiga.openInspector());
        return () => amiga.inspector.close();
    });

    // The core formats the numbers in the tables
    $effect(() => {
        void preferences.inspector.format;
        untrack(() => amiga.inspector.refresh());
    });

    function onkey(e: KeyboardEvent, down: boolean) {

        if (!visible) return;
        audio.unblock();

        // The user edits a name in the sidebar, answers a question, enters a command, or works with the inspector
        if (dialogOpen || amiga.shell.isOpen || (e.target as Element).closest?.('aside, dialog, [data-inspector]')) return;

        // Leave the shortcuts of the browser alone, such as Command+R
        if (e.metaKey && !e.code.startsWith('Meta')) return;

        if (e.repeat) { if (amiga.poweredOn) e.preventDefault(); return; }
        if (amiga.key(e.code, down)) e.preventDefault();

        // macOS doesn't report the release of keys pressed together with Command
        if (!down && e.code.startsWith('Meta')) amiga.releaseKeys();
    }

    // Nothing can be saved while the browser closes the page
    function onbeforeunload(e: BeforeUnloadEvent) {
        if (amiga.modified.length > 0 || amiga.isModified) e.preventDefault();
    }
</script>

{#snippet panel(name: PanelName)}
    {#if name === 'registers'}<SiAmRegistersPanel />
    {:else if name === 'cpu'}<SiAmProgramPanel />
    {:else if name === 'trace'}<SiAmTracePanel />
    {:else if name === 'breakpoints'}<SiAmGuardsPanel />
    {:else if name === 'memory'}<SiAmMemoryPanel />
    {:else if name === 'cia'}<SiAmCIAPanel />
    {:else if name === 'agnus'}<SiAmAgnusPanel />
    {:else if name === 'denise'}<SiAmDenisePanel />
    {:else if name === 'colors'}<SiAmColorsPanel />
    {:else if name === 'sprites'}<SiAmSpritesPanel />
    {:else if name === 'paula'}<SiAmPaulaPanel />
    {:else if name === 'copper'}<SiAmCopperPanel />
    {:else if name === 'blitter'}<SiAmBlitterPanel />
    {:else if name === 'ports'}<SiAmControlPortsPanel />
    {:else if name === 'serial'}<SiAmSerialPortPanel />
    {:else if name === 'events'}<SiAmEventsPanel />
    {:else if name === 'logic'}<SiAmLogicPanel />
    {:else if name === 'xray'}<SiAmXRayPanel />{/if}
{/snippet}

<svelte:window onkeydown={(e) => onkey(e, true)} onkeyup={(e) => onkey(e, false)} {onbeforeunload}
               onblur={() => amiga.releaseKeys()} onpointerup={() => { if (visible) audio.unblock(); }} />
<svelte:document onfullscreenchange={() => actions.updateFullscreen()} />

<div class={visible ? 'contents' : 'hidden'}>
    <SiWindow {opened} {actions} inspector={showsInspector ? { emulator: amiga, arrangement: 'amigaPanels', panels, panel, onclose: () => actions.showInspector = false } : undefined}>
        {#snippet menu()}<SiAmMenu />{/snippet}
        {#snippet toolbar()}<SiAmToolbar />{/snippet}
        {#snippet statusBar()}<SiAmStatusbar />{/snippet}
        {#snippet input(width, height)}
            {#if visible && actions.showKeyboard}
                <SiAmKeyboard {width} {height} onclose={() => actions.showKeyboard = false} />
            {:else if visible && amiga.poweredOn && !amiga.shell.isOpen && amiga.ports.includes('touch')}
                <SiTouchJoystick {width} {height} onmove={(x, y) => amiga.moveStick(x, y)} onfire={(down) => amiga.pressFire(down)} />
            {/if}
        {/snippet}
        <SiAmCanvas {machine} {snapshot} />
        {#if !amiga.poweredOn}
            {#if !machine}<SiAmStart />{:else if !amiga.showsNoise}<div class="absolute inset-0 bg-black"></div>{/if}
        {/if}
        {#if visible && amiga.shell.isOpen}<SiRetroShell shell={amiga.shell} enabled={!dialogOpen} />{/if}
        {#if visible}<SiAmDropOverlay />{/if}
        {#if amiga.saving}
            <div class="text-huge absolute inset-0 z-30 flex items-center justify-center bg-black/80 font-bold text-white" transition:fade={{ duration: 200 }}>Saving...</div>
        {/if}
    </SiWindow>
</div>

{#if actions.showSettings}
    <SiAmConfigWindow />
{/if}

{#if amiga.error}
    <SuDialog title="Something went wrong" text={amiga.error} image={help} onclose={() => amiga.error = ''} />
{:else if actions.request}
    <SuDialog title={actions.request.title} text={(visible ? '' : `${machine?.manifest.name} is about to be closed. `) + actions.request.text} image={help} okLabel={actions.request.okLabel} otherLabel={actions.request.otherLabel} cancelable
              onaccept={actions.request.accept} onother={actions.request.other} onclose={() => actions.request = null} />
{:else if actions.showAbout}
    <SuDialog title="Silicium Online" text={'An early version.\n\nCopyright (C) Dirk W. Hoffmann'} image={icon} onclose={() => actions.showAbout = false} />
{/if}
