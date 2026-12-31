<!-- The list of all machines (see HubSidebar.qml) -->
<script lang="ts">
    import { tick } from 'svelte';
    import SuSymbol from '../sulfur/SuSymbol.svelte';
    import SuMenu from '../sulfur/SuMenu.svelte';
    import { running } from '../running.svelte';
    import { library, snapshotKey, snapshotsOf, type Machine } from './library.svelte';
    import { actions } from './HubActions.svelte';
    import { machineItems, snapshotItems } from './menus';
    import { snapshotName, type Snapshot } from './rvm';
    import amigaCore from '../assets/amiga-core.png';
    import c64Core from '../assets/c64-core.png';
    import atariCore from '../assets/atari-core.png';
    import ledPaused from '../assets/led-round-yellow.png';
    import ledRunning from '../assets/led-round-green.png';
    import play from '../assets/play.svg';
    import pause from '../assets/pause.svg';
    import power from '../assets/power.svg';

    const icons = { AMIGA: amigaCore, C64: c64Core, ATARI2600: atariCore };

    // The states of the machines that are open in this tab or in others. Machines that are switched off look like all others.
    const leds = {
        paused: { image: ledPaused, text: 'Paused' }, running: { image: ledRunning, text: 'Running' }
    };

    let collapsed = $state<Record<string, boolean>>({});
    let menu = $state.raw<{ machine: Machine, snapshot?: Snapshot, x: number, y: number } | null>(null);
    let list: HTMLElement;
    let isTouch = false;                        // The status icon is touched with a finger

    // The arrow keys and the return key work as soon as the hub appears
    $effect(() => {
        if (running.isVisible) return;
        tick().then(() => {
            const element = document.activeElement;
            if (!actions.editing && (element === document.body || list?.contains(element))) list?.focus({ preventScroll: true });
        });
    });

    // Keep the selected machine in sight
    $effect(() => {
        if (running.selected) tick().then(() => list?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }));
    });

    // A click on the selected item brings back the start screen, unless the machine is open or covered by the assistant
    function click(e: MouseEvent, key: string) {
        if (e.detail > 1) return;               // The second click of a double-click
        if (!running.isVisible && !actions.showAssistant && key === library.selected && !running.isOpen(key)) library.selected = '';
        else running.select(key);
        actions.showAssistant = false;
    }

    function start(machine: Machine) {
        if (!running.powerOn(machine)) actions.start(machine);
        actions.showAssistant = false;
    }

    function resume(machine: Machine) {
        running.run(machine);
        actions.showAssistant = false;
    }

    function openMenu(e: MouseEvent, machine: Machine, snapshot?: Snapshot) {
        e.preventDefault();

        // Leave enough space for the menu
        menu = { machine, snapshot, x: Math.min(e.clientX, innerWidth - 170), y: Math.min(e.clientY, innerHeight - 200) };
    }

    function onkeydown(e: KeyboardEvent) {
        if (actions.editing || running.isVisible) return;
        const { current, currentSnapshot } = library;
        switch (e.key) {
            case 'ArrowDown':   library.walk(1); break;
            case 'ArrowUp':     library.walk(-1); break;
            case 'ArrowRight':  if (current) library.expanded[current.key] = true; break;
            case 'ArrowLeft':   if (current) collapse(current); break;
            case 'Enter':       actions.start(current, currentSnapshot); break;
            case 'F2':          if (current) actions.rename(current, currentSnapshot); break;
            default:            return;
        }
        e.preventDefault();
    }

    // The selection must not disappear
    function collapse(machine: Machine) {
        library.expanded[machine.key] = false;
        if (library.current === machine) library.selected = machine.key;
    }

    function finishEditing(machine: Machine, snapshot?: Snapshot, name?: string) {
        actions.editing = '';
        if (name !== undefined) snapshot ? library.renameSnapshot(machine, snapshot, name) : library.rename(machine, name);
        if (!running.isVisible) list.focus();
    }

    const focus = (input: HTMLInputElement) => { input.focus(); input.select(); };
</script>

<svelte:window onpointerdown={(e) => { if (!(e.target as Element).closest('#item-menu')) menu = null; }} />

<!-- A disc with a cut-out symbol -->
{#snippet disc(url: string)}<span class="size-3.5 bg-current" style:mask={`url("${url}") center / contain no-repeat`}></span>{/snippet}

<!-- A machine, or one of its snapshots -->
{#snippet row(machine: Machine, snapshot: Snapshot | undefined, key: string, name: string, isSelected = key === running.selected)}
    <!-- svelte-ignore a11y_click_events_have_key_events (handled by the list) -->
    <div role="option" aria-selected={isSelected} tabindex="-1"
         class="group/row flex h-6.5 cursor-default items-center gap-1 rounded-su pr-1 {snapshot ? 'pl-11' : 'pl-5.5'} {isSelected ? 'bg-accent text-accent-text' : 'hover:bg-background'}"
         onclick={(e) => click(e, key)} ondblclick={() => actions.start(machine, snapshot)}
         oncontextmenu={(e) => openMenu(e, machine, snapshot)}>
        {#if snapshot}
            <span class="flex w-4.5 shrink-0 justify-center {isSelected ? '' : 'text-tertiary'}"><SuSymbol symbol="camera" size={16} /></span>
        {:else}
            <span class="flex w-4.5 shrink-0 translate-y-px justify-center {isSelected ? '' : 'text-tertiary'}">
                {#if machine.manifest.readOnly}
                    <SuSymbol symbol="lock" size={16} />
                {:else if snapshotsOf(machine).length > 0}
                    <button tabindex="-1" class="flex" aria-label="Snapshots" aria-expanded={!!library.expanded[machine.key]} ondblclick={(e) => e.stopPropagation()}
                            onclick={(e) => { e.stopPropagation(); library.expanded[machine.key] ? collapse(machine) : library.expanded[machine.key] = true; }}>
                        <SuSymbol symbol={library.expanded[machine.key] ? 'caret-down' : 'caret-right'} size={16} />
                    </button>
                {/if}
            </span>
            {#if machine.damage}
                <span class="flex w-4.5 shrink-0 justify-center" title="This machine is damaged"><SuSymbol symbol="warning" size={16} /></span>
            {:else}
                <img src={icons[machine.manifest.platform]} alt="" class="size-4.5 shrink-0 object-contain">
            {/if}
        {/if}
        {#if actions.editing === key}
            <input class="bg-background text-primary h-5.5 min-w-0 flex-1 rounded-su px-1 select-text" value={name}
                   aria-label="Name" maxlength="100" {@attach focus} onblur={() => { if (actions.editing === key) finishEditing(machine, snapshot); }}
                   ondblclick={(e) => e.stopPropagation()}
                   onkeydown={(e) => {
                       if (e.isComposing) return;
                       if (e.key === 'Enter') finishEditing(machine, snapshot, e.currentTarget.value);
                       if (e.key === 'Escape') finishEditing(machine, snapshot);
                       e.stopPropagation();
                   }}>
        {:else}
            <span class="min-w-0 flex-1 truncate" title={name}>{name}</span>
        {/if}
        {#if !snapshot}
            {const status = $derived(running.stateOf(machine))}
            {#if status && status.state !== 'off'}
                {const text = $derived(leds[status.state].text + (status.isHere ? '' : ' in another tab'))}
                {#if status.isHere}
                    <!-- Turns into two buttons under the mouse. A finger could hit them by accident and opens the menu instead. -->
                    {const isPaused = $derived(status.state === 'paused')}
                    {const label = $derived(isPaused ? 'Run' : 'Pause')}
                    <button tabindex="-1" class="-mr-1 hidden h-6.5 w-6 shrink-0 items-center justify-center opacity-70 group-hover/row:flex hover:opacity-100"
                            aria-label="Power Off" title="Power Off"
                            onmousedown={(e) => e.preventDefault()} onpointerdown={(e) => isTouch = e.pointerType === 'touch'}
                            ondblclick={(e) => e.stopPropagation()}
                            onclick={(e) => { e.stopPropagation(); if (e.detail > 1) return; isTouch ? openMenu(e, machine) : running.powerOff(machine); }}>
                        {@render disc(power)}
                    </button>
                    <!-- Located where the start button was. The second click of a double-click must not pause the machine. -->
                    <button tabindex="-1" class="-mr-1 flex h-6.5 w-6 shrink-0 items-center justify-center" aria-label="{text}, {label}"
                            onmousedown={(e) => e.preventDefault()} onpointerdown={(e) => isTouch = e.pointerType === 'touch'}
                            ondblclick={(e) => e.stopPropagation()}
                            onclick={(e) => { e.stopPropagation(); if (e.detail > 1) return; if (isTouch) openMenu(e, machine); else if (isPaused) resume(machine); else running.pause(machine); }}>
                        <img src={leds[status.state].image} alt={text} title={text} class="size-4 group-hover/row:hidden">
                        <span class="hidden opacity-70 group-hover/row:flex hover:opacity-100" title={label}>{@render disc(isPaused ? play : pause)}</span>
                    </button>
                {:else}
                    <img src={leds[status.state].image} alt={text} title={text} class="size-4 shrink-0">
                {/if}
            {:else if running.canPowerOn(machine)}
                <!-- Only appears under the mouse. A finger selects the machine and starts it in the hub. -->
                <button tabindex="-1" class="-mr-1 hidden h-6.5 w-6 shrink-0 items-center justify-center opacity-70 group-hover/row:flex hover:opacity-100" aria-label="Start" title="Start"
                        onmousedown={(e) => e.preventDefault()} ondblclick={(e) => e.stopPropagation()}
                        onclick={(e) => { e.stopPropagation(); if (e.detail <= 1) start(machine); }}>
                    {@render disc(play)}
                </button>
            {/if}
        {/if}
    </div>
{/snippet}

<div class="bg-surface flex h-full min-h-0 flex-col">
    <div role="listbox" aria-label="Virtual Machines" tabindex="0" class="min-h-0 flex-1 overflow-y-auto p-1 outline-none" bind:this={list} {onkeydown}>
        {#each library.sections as section (section.id)}
            <button class="text-secondary flex h-6.5 w-full items-center gap-1 text-[12px] font-bold" aria-expanded={!collapsed[section.id]}
                    onclick={() => collapsed[section.id] = !collapsed[section.id]}>
                <span class="flex w-4.5 translate-y-px justify-center"><SuSymbol symbol={collapsed[section.id] ? 'caret-right' : 'caret-down'} size={16} /></span>
                {section.title}
            </button>
            {#if !collapsed[section.id]}
                {#each section.machines as machine (machine.key)}
                    {@render row(machine, undefined, machine.key, machine.manifest.name)}
                    {#if library.expanded[machine.key]}
                        {#each snapshotsOf(machine) as snapshot (snapshot.binary)}
                            {@render row(machine, snapshot, snapshotKey(machine, snapshot), snapshotName(snapshot))}
                        {/each}
                    {/if}
                {/each}
            {/if}
        {/each}
    </div>
</div>

{#if menu}
    <div id="item-menu" class="fixed z-50" style:left="{menu.x}px" style:top="{menu.y}px">
        <SuMenu items={menu.snapshot ? snapshotItems(menu.machine, menu.snapshot) : machineItems(menu.machine)} onclose={() => menu = null} />
    </div>
{/if}
