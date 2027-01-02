<!-- The player. It shows a picture of the program, and loads the emulator when the user starts it. -->
<script lang="ts">
    import { onMount, untrack } from 'svelte';
    import { fade } from 'svelte/transition';
    import { audio } from '../emulator/audio.svelte';
    import { addressOf } from '../emulator/core';
    import { keyHint } from '../emulator/key-hint.svelte';
    import { stickActions } from '../emulator/key-sets.svelte';
    import SiCanvas from '../emulator/SiCanvas.svelte';
    import SiKeyHint from '../emulator/SiKeyHint.svelte';
    import SiRetroShell from '../emulator/SiRetroShell.svelte';
    import type { Machine } from '../hub/library.svelte';
    import SuSymbol from '../sulfur/SuSymbol.svelte';
    import { createEmulator, findMachine, pictureOf, type Running } from './machines';
    import SiPlayerBar from './SiPlayerBar.svelte';

    let machine = $state.raw<Machine>();
    let running = $state.raw<Running>();
    let started = $state(false);                // The user has pressed the play button
    let error = $state('');
    let barVisible = $state(true);
    let menuOpen = $state(false);
    let fullscreen = $state(false);
    let visible = $state(true);                 // False if the player is scrolled out of view
    let waiting = false;                        // Continues when the player is visible again
    let hideTimer = 0;
    let frame: HTMLElement;

    const emulator = $derived(running?.emulator);
    const isRunning = $derived(!!emulator?.poweredOn && !emulator.paused);
    const showsPoster = $derived(!emulator?.loaded || emulator.starting);
    const showsShell = $derived(!showsPoster && !!emulator?.shell.isOpen);
    const showsBar = $derived(!showsPoster && (barVisible || !isRunning || menuOpen || showsShell) && !emulator?.mouseCaptured);

    // The drives and ports whose media can be swapped. Empty ones are only offered if the program doesn't use another one.
    let usedSlots = $state.raw<string[]>([]);
    const slots = $derived(showsPoster || !running ? [] : running.slots().filter(({ name, media }) =>
        media.length > 0 && (usedSlots.length === 0 || usedSlots.includes(name))));

    // This is decided when the machine has started, because a drive is empty for a moment while a disk is swapped
    $effect(() => {
        if (showsPoster) usedSlots = [];
        else untrack(() => usedSlots = slots.filter(({ inUse }) => inUse).map(({ name }) => name));
    });
    const message = $derived(error || emulator?.error);

    // All players of a web page know each other, because only one of them runs at a time
    const channel = new BroadcastChannel('player');
    channel.onmessage = () => {
        waiting = false;
        if (isRunning) void emulator?.pause();
    };
    $effect(() => { if (isRunning) channel.postMessage('running'); });

    onMount(() => {

        findMachine(location.hash.slice(1)).then((result) => {
            machine = result;
            document.title = result.manifest.name;
        }).catch((e: Error) => error = e.message);

        const observer = new IntersectionObserver((entries) => visible = entries[entries.length - 1].isIntersecting);
        observer.observe(frame);
        return () => observer.disconnect();
    });

    // Pause while the player is scrolled out of view
    $effect(() => {
        if (!visible && isRunning) {
            waiting = true;
            void emulator?.pause();
        } else if (visible && waiting) {
            waiting = false;
            void emulator?.run();
        }
    });

    async function start() {
        if (started || !machine) return;
        started = true;
        audio.prepare();                        // Browsers demand that this is done immediately
        try {
            const result = await createEmulator(machine);
            result.emulator.shell.onquit = stop;
            running = result;
        } catch (e) {
            console.error(e);
            error = "Can't load the emulator. Check your connection and reload the page.";
        }
    }

    // Returns to the picture. Called when the user has entered 'shutdown' in RetroShell.
    function stop() {
        keyHint.clear();
        running = undefined;
        started = waiting = menuOpen = false;
    }

    function runOrPause() {
        waiting = false;
        void (isRunning ? emulator?.pause() : emulator?.run());
    }

    // The bar appears when the mouse is moved, and disappears after a while
    function showBar() {
        barVisible = true;
        clearTimeout(hideTimer);
        hideTimer = window.setTimeout(() => barVisible = false, 2500);
    }

    $effect(() => { if (!showsPoster) showBar(); });

    function toggleFullscreen() {
        const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        change.catch((e: Error) => console.warn(e));
    }

    function onkey(e: KeyboardEvent, down: boolean) {
        if (!running || showsPoster) return;
        audio.unblock();
        if (showsShell || menuOpen || emulator?.error) return;

        // Leave the shortcuts of the browser alone, and the keys that operate the buttons of the player
        if (e.metaKey && !e.code.startsWith('Meta') || e.code === 'Tab') return;
        if ((e.target as Element).closest?.('button, input, a')) return;

        if (e.repeat) { e.preventDefault(); return; }
        if (running.key(e, down)) e.preventDefault();

        // macOS doesn't report the release of keys pressed together with Command
        if (!down && e.code.startsWith('Meta')) running.emulator.releaseKeys();
    }

    const poster = $derived(machine && pictureOf(machine));
</script>

<svelte:window onkeydown={(e) => onkey(e, true)} onkeyup={(e) => onkey(e, false)}
               onblur={() => emulator?.releaseKeys()} onpointerup={() => audio.unblock()} />
<svelte:document onfullscreenchange={() => fullscreen = !!document.fullscreenElement} />

<div class="relative h-full overflow-hidden bg-black text-white {showsBar || showsPoster ? '' : 'cursor-none'}" role="presentation" bind:this={frame}
     onpointermove={showBar} onpointerdown={showBar} onpointerleave={() => { if (isRunning) barVisible = false; }}>

    {#if emulator && machine}
        <SiCanvas mouseCaptured={emulator.mouseCaptured} touchable={emulator.poweredOn && emulator.ports.includes('mouse')}
                  onopen={(canvas) => emulator.open(canvas, machine!)} onclose={() => emulator.close()}
                  onresize={(w, h) => emulator.resize(w, h)}
                  oncapture={() => emulator.captureMouse()}
                  oncapturechange={(captured) => emulator.mouseCaptured = captured}
                  onmousebutton={(button, down) => emulator.mouseButton(button, down)}
                  onmousemove={(dx, dy) => emulator.moveMouse(dx, dy)} />
        {#if !showsPoster && !emulator.poweredOn}<div class="absolute inset-0 bg-black"></div>{/if}
        <SiKeyHint title="Joystick" />
        {#if showsShell}<div class="absolute inset-x-0 top-0 bottom-13 z-20"><SiRetroShell shell={emulator.shell} enabled={!menuOpen && !emulator.error} /></div>{/if}
    {/if}

    {#if showsPoster && !message}
        <div class="absolute inset-0 bg-black" out:fade={{ duration: 200 }}>
            {#if machine}
                {#if poster}<img src={poster} alt="" class="absolute inset-0 size-full object-contain" draggable="false">{/if}
                <div class="absolute inset-x-0 top-0 bg-linear-to-b from-black/80 to-transparent p-4 pb-10">
                    <h1 class="text-huge truncate font-bold">{machine.manifest.name}</h1>
                    {#if machine.manifest.meta?.author}<p class="text-regular truncate text-white/80">{machine.manifest.meta.author}</p>{/if}
                </div>
                <button class="group absolute inset-0 flex items-center justify-center outline-none" aria-label="Play {machine.manifest.name}" disabled={started} onclick={start}>
                    <span class="flex size-20 items-center justify-center rounded-full bg-black/70 ring-2 ring-white/80 transition group-enabled:group-hover:scale-110 group-enabled:group-hover:bg-black/90 group-focus-visible:ring-4">
                        {#if started}
                            <span class="animate-spin"><SuSymbol symbol="circle-notch" size={48} /></span>
                        {:else}
                            <svg viewBox="0 0 20 20" class="ml-1 size-10 fill-current" aria-hidden="true"><path d="M4 2.8v14.4a1 1 0 0 0 1.53.85l11.5-7.2a1 1 0 0 0 0-1.7l-11.5-7.2A1 1 0 0 0 4 2.8Z" /></svg>
                        {/if}
                    </span>
                </button>
            {:else}
                <div class="absolute inset-0 flex items-center justify-center" role="status" aria-label="Loading"><span class="animate-spin"><SuSymbol symbol="circle-notch" size={48} /></span></div>
            {/if}
        </div>
    {/if}

    {#if message}
        <div class="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-black/80 p-6 text-center" role="alert">
            <p class="text-large">{message}</p>
            {#if emulator && !showsPoster && !error}<button class="overlay-box px-6 py-1.5" onclick={() => emulator.error = ''}>OK</button>{/if}
        </div>
    {:else if showsBar && machine}
        <SiPlayerBar {isRunning} {fullscreen} {slots} {showsShell} bind:menuOpen link={machine.key && addressOf('') + machine.key} onrun={runOrPause}
                     onreset={() => void emulator?.hardReset()} onkeys={() => keyHint.current ? keyHint.clear() : keyHint.show({ set: 'keys', actions: stickActions.map(({ action }) => action) })}
                     onshell={() => emulator?.toggleShell()} onfullscreen={toggleFullscreen} onleave={() => { waiting = false; if (isRunning) void emulator?.pause(); }} />
    {/if}
</div>
