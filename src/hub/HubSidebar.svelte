<!-- The list of all machines (see HubSidebar.qml) -->
<script lang="ts">
    import { tick } from 'svelte';
    import SuSymbol from '../sulfur/SuSymbol.svelte';
    import SuMenu from '../sulfur/SuMenu.svelte';
    import { library, type Machine } from './library.svelte';
    import { actions } from './HubActions.svelte';
    import { machineItems } from './menus';
    import amigaCore from '../assets/amiga-core.png';
    import c64Core from '../assets/c64-core.png';
    import atariCore from '../assets/atari-core.png';
    import github from '../assets/github.svg';

    const icons = { AMIGA: amigaCore, C64: c64Core, ATARI2600: atariCore };

    let collapsed = $state<Record<string, boolean>>({});
    let menu = $state.raw<{ machine: Machine, x: number, y: number } | null>(null);
    let list: HTMLElement;

    const isSelected = (machine: Machine) => machine.key === library.selected;

    // Keep the selected machine in sight
    $effect(() => {
        if (library.selected) tick().then(() => list?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }));
    });

    function openMenu(e: MouseEvent, machine: Machine) {
        e.preventDefault();

        // Leave enough space for the menu
        menu = { machine, x: Math.min(e.clientX, innerWidth - 170), y: Math.min(e.clientY, innerHeight - 170) };
    }

    function onkeydown(e: KeyboardEvent) {
        if (actions.editing) return;
        switch (e.key) {
            case 'ArrowDown':   library.step(1); break;
            case 'ArrowUp':     library.step(-1); break;
            case 'Enter':       actions.start(library.current); break;
            case 'F2':          if (library.current && !library.current.isShowcase) actions.rename(library.current); break;
            default:            return;
        }
        e.preventDefault();
    }

    function finishEditing(name?: string) {
        const machine = library.find(actions.editing);
        actions.editing = '';
        if (machine && name !== undefined) library.rename(machine, name);
        list.focus();
    }

    const focus = (input: HTMLInputElement) => { input.focus(); input.select(); };
</script>

<svelte:window onpointerdown={(e) => { if (!(e.target as Element).closest('#item-menu')) menu = null; }} />

<div class="bg-surface flex h-full min-h-0 flex-col">
    <div role="listbox" aria-label="Virtual Machines" tabindex="0" class="min-h-0 flex-1 overflow-y-auto p-1 outline-none" bind:this={list} {onkeydown}>
        {#each library.sections as section (section.platform)}
            <button class="text-secondary flex h-6.5 w-full items-center gap-1 text-[12px] font-bold" aria-expanded={!collapsed[section.platform]}
                    onclick={() => collapsed[section.platform] = !collapsed[section.platform]}>
                <span class="flex w-4.5 translate-y-px justify-center"><SuSymbol symbol={collapsed[section.platform] ? 'caret-right' : 'caret-down'} size={16} /></span>
                {section.title}
            </button>
            {#if !collapsed[section.platform]}
                {#each section.machines as machine (machine.key)}
                    <!-- svelte-ignore a11y_click_events_have_key_events (handled by the list) -->
                    <div role="option" aria-selected={isSelected(machine)} tabindex="-1"
                         class="flex h-6.5 cursor-default items-center gap-1 rounded-su pr-1 pl-5.5 {isSelected(machine) ? 'bg-accent text-accent-text' : 'hover:bg-background'}"
                         onclick={() => library.selected = machine.key} ondblclick={() => actions.start(machine)}
                         oncontextmenu={(e) => openMenu(e, machine)}>
                        <span class="flex w-4.5 shrink-0 translate-y-px justify-center {isSelected(machine) ? '' : 'text-tertiary'}">
                            {#if machine.manifest.readOnly}<SuSymbol symbol="lock" size={16} />{/if}
                        </span>
                        <img src={icons[machine.manifest.platform]} alt="" class="size-4.5 shrink-0 object-contain">
                        {#if actions.editing === machine.key}
                            <input class="bg-background text-primary h-5.5 min-w-0 flex-1 rounded-su px-1 select-text" value={machine.manifest.name}
                                   aria-label="Name" maxlength="100" {@attach focus} onblur={() => { if (actions.editing === machine.key) finishEditing(); }}
                                   ondblclick={(e) => e.stopPropagation()}
                                   onkeydown={(e) => {
                                       if (e.isComposing) return;
                                       if (e.key === 'Enter') finishEditing(e.currentTarget.value);
                                       if (e.key === 'Escape') finishEditing();
                                       e.stopPropagation();
                                   }}>
                        {:else}
                            <span class="min-w-0 flex-1 truncate" title={machine.manifest.name}>{machine.manifest.name}</span>
                        {/if}
                    </div>
                {/each}
            {/if}
        {/each}
    </div>
    <a href="https://github.com/silicium-online/silicium-online" target="_blank" rel="noopener"
       class="text-tertiary hover:text-primary text-tiny flex items-center gap-1.5 p-2 max-sm:hidden">
        <span class="size-5 bg-current" style:mask={`url("${github}") center / contain no-repeat`}></span>
        <span>Silicium Online<br>An early version</span>
    </a>
</div>

{#if menu}
    <div id="item-menu" class="fixed z-50" style:left="{menu.x}px" style:top="{menu.y}px">
        <SuMenu items={machineItems(menu.machine)} onclose={() => menu = null} />
    </div>
{/if}
