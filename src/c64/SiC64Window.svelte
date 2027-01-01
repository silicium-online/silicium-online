<!-- The window of SiC64 (see SiC64Window.qml) -->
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
    import SiC64Menu from './SiC64Menu.svelte';
    import SiC64Toolbar from './SiC64Toolbar.svelte';
    import SiC64Statusbar from './SiC64Statusbar.svelte';
    import SiC64Canvas from './SiC64Canvas.svelte';
    import SiC64DropOverlay from './SiC64DropOverlay.svelte';
    import SiC64Keyboard from './keyboard/SiC64Keyboard.svelte';
    import SiC64ConfigWindow from './config/SiC64ConfigWindow.svelte';
    import SiC64RegistersPanel from './inspector/SiC64RegistersPanel.svelte';
    import SiC64ProgramPanel from './inspector/SiC64ProgramPanel.svelte';
    import SiC64CIAPanel from './inspector/SiC64CIAPanel.svelte';
    import SiC64VICPanel from './inspector/SiC64VICPanel.svelte';
    import SiC64SIDPanel from './inspector/SiC64SIDPanel.svelte';
    import SiC64EventsPanel from './inspector/SiC64EventsPanel.svelte';
    import SiC64LogicPanel from './inspector/SiC64LogicPanel.svelte';
    import SiC64XRayPanel from './inspector/SiC64XRayPanel.svelte';
    import SiC64MemoryPanel from './inspector/SiC64MemoryPanel.svelte';
    import SiC64TracePanel from './inspector/SiC64TracePanel.svelte';
    import SiC64BreakpointsPanel from './inspector/SiC64BreakpointsPanel.svelte';
    import type { InspectorProps } from '../emulator/inspector/panels';
    import { preferences, type PanelName } from '../preferences.svelte';
    import { layout } from '../layout.svelte';
    import { C64 } from './c64.svelte';
    import { Actions } from './SiC64Actions.svelte';
    import { provideC64 } from './context';
    import help from '../assets/help.png';
    import icon from '../assets/app-vc.png';

    const c64 = new C64();
    const actions = new Actions(c64);
    provideC64({ c64, actions });

    // The window is invisible while the user visits the hub or another machine. Its dialogs are not, because it may have to be closed from there.
    let { opened, visible }: { opened: Opened, visible: boolean } = $props();
    const { machine, snapshot } = $derived(opened);

    onMount(() => {
        actions.updateFullscreen();
        opened.emulator = actions;
        c64.shell.onquit = () => { if (machine) void running.powerOff(machine); };
    });

    // The address in the browser must be right while the user answers a question
    $effect(() => { if (actions.request) router.stay(); });

    // Tell the user if the machine starts with a disk that can't be used
    const uselessDisk = $derived(c64.keepsChanges ? c64.drives.findIndex(({ hasDisk, hasRom }) => hasDisk && !hasRom) : -1);
    $effect(() => {
        if (uselessDisk >= 0 && !untrack(() => actions.showSettings)) untrack(() => actions.checkDrive(uselessDisk));
    });

    const dialogOpen = $derived(!!actions.request || !!c64.error || actions.showAbout || actions.showSettings || hub.showSettings);
    $effect(() => { c64.ignoresPads = dialogOpen; });

    // The emulator only collects data while the inspector is open
    const showsInspector = $derived(actions.showInspector && c64.loaded && !layout.isPhone);
    const panels: InspectorProps['panels'] = [
        { text: 'CPU (Registers)', value: 'registers' }, { text: 'CPU (Program)', value: 'cpu' },
        { text: 'Trace', value: 'trace' }, { text: 'Breakpoints', value: 'breakpoints' }, { text: 'Memory', value: 'memory' },
        { text: 'CIA', value: 'cia' }, { text: 'VICII', value: 'vic' }, { text: 'SID', value: 'sid' },
        { text: 'Events', value: 'events' }, { text: 'Logic Analyzer', value: 'logic' }, { text: 'XRay', value: 'xray' }
    ];
    $effect(() => {
        if (!showsInspector) return;
        untrack(() => c64.openInspector());
        return () => c64.inspector.close();
    });

    // The core formats the numbers in the tables
    $effect(() => {
        void preferences.inspector.format;
        untrack(() => c64.inspector.refresh());
    });

    function onkey(e: KeyboardEvent, down: boolean) {

        if (!visible) return;
        audio.unblock();

        // The user edits a name in the sidebar, answers a question, enters a command, or works with the inspector
        if (dialogOpen || c64.shell.isOpen || (e.target as Element).closest?.('aside, dialog, [data-inspector]')) return;

        // Leave the shortcuts of the browser alone, such as Command+R
        if (down && (e.metaKey || e.ctrlKey && !e.altKey)) return;

        if (e.repeat) { if (c64.poweredOn) e.preventDefault(); return; }
        if (c64.key(e, down)) e.preventDefault();

        // macOS doesn't report the release of keys pressed together with Command
        if (!down && e.code.startsWith('Meta')) c64.releaseKeys();
    }

    // Nothing can be saved while the browser closes the page
    function onbeforeunload(e: BeforeUnloadEvent) {
        if (c64.modified.length > 0 || c64.isModified) e.preventDefault();
    }
</script>

{#snippet panel(name: PanelName)}
    {#if name === 'registers'}<SiC64RegistersPanel />
    {:else if name === 'cpu'}<SiC64ProgramPanel />
    {:else if name === 'trace'}<SiC64TracePanel />
    {:else if name === 'breakpoints'}<SiC64BreakpointsPanel />
    {:else if name === 'memory'}<SiC64MemoryPanel />
    {:else if name === 'cia'}<SiC64CIAPanel />
    {:else if name === 'vic'}<SiC64VICPanel />
    {:else if name === 'sid'}<SiC64SIDPanel />
    {:else if name === 'events'}<SiC64EventsPanel />
    {:else if name === 'logic'}<SiC64LogicPanel />
    {:else if name === 'xray'}<SiC64XRayPanel />{/if}
{/snippet}

<svelte:window onkeydown={(e) => onkey(e, true)} onkeyup={(e) => onkey(e, false)} {onbeforeunload}
               onblur={() => c64.releaseKeys()} onpointerup={() => { if (visible) audio.unblock(); }} />
<svelte:document onfullscreenchange={() => actions.updateFullscreen()} />

<div class={visible ? 'contents' : 'hidden'}>
    <SiWindow {opened} {actions} inspector={showsInspector ? { emulator: c64, arrangement: 'c64Panels', panels, panel, onclose: () => actions.showInspector = false } : undefined}>
        {#snippet menu()}<SiC64Menu />{/snippet}
        {#snippet toolbar()}<SiC64Toolbar />{/snippet}
        {#snippet statusBar()}<SiC64Statusbar />{/snippet}
        {#snippet input(width, height)}
            {#if visible && actions.showKeyboard}
                <SiC64Keyboard {width} {height} onclose={() => actions.showKeyboard = false} />
            {:else if visible && c64.poweredOn && !c64.shell.isOpen && c64.ports.includes('touch')}
                <SiTouchJoystick {width} {height} onmove={(x, y) => c64.moveStick(x, y)} onfire={(down) => c64.pressFire(down)} />
            {/if}
        {/snippet}
        <SiC64Canvas {machine} {snapshot} />
        {#if !c64.poweredOn && !c64.showsNoise}<div class="absolute inset-0 bg-black"></div>{/if}
        {#if visible && c64.shell.isOpen}<SiRetroShell shell={c64.shell} enabled={!dialogOpen} />{/if}
        {#if visible}<SiC64DropOverlay />{/if}
        {#if c64.saving}
            <div class="text-huge absolute inset-0 z-30 flex items-center justify-center bg-black/80 font-bold text-white" transition:fade={{ duration: 200 }}>Saving...</div>
        {/if}
    </SiWindow>
</div>

{#if actions.showSettings}
    <SiC64ConfigWindow />
{/if}

{#if c64.error}
    <SuDialog title="Something went wrong" text={c64.error} image={help} onclose={() => c64.error = ''} />
{:else if actions.request}
    <SuDialog title={actions.request.title} text={(visible ? '' : `${machine?.manifest.name} is about to be closed. `) + actions.request.text} image={help} okLabel={actions.request.okLabel} otherLabel={actions.request.otherLabel} cancelable
              onaccept={actions.request.accept} onother={actions.request.other} onclose={() => actions.request = null} />
{:else if actions.showAbout}
    <SuDialog title="Silicium Online" text={'An early version.\n\nCopyright (C) Dirk W. Hoffmann'} image={icon} onclose={() => actions.showAbout = false} />
{/if}
