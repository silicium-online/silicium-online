<!-- Shows the selected machine (see HubPreview.qml) -->
<script lang="ts">
    import { fade } from 'svelte/transition';
    import SuSymbol from '../sulfur/SuSymbol.svelte';
    import HubInfo from './HubInfo.svelte';
    import { running } from '../running.svelte';
    import { library, snapshotKey, type Machine } from './library.svelte';
    import { actions } from './HubActions.svelte';
    import { snapshotName, type Snapshot } from './rvm';
    import amigaEngine from '../assets/amiga-engine.png';
    import c64Engine from '../assets/c64-engine.png';
    import atariEngine from '../assets/atari-engine.png';

    let { machine, snapshot }: { machine: Machine, snapshot?: Snapshot } = $props();

    const engines = { AMIGA: amigaEngine, C64: c64Engine, ATARI2600: atariEngine };
    const meta = $derived(machine.manifest.meta);
    const name = $derived(snapshot ? snapshotName(snapshot) : machine.manifest.name);
    const { created, modified } = $derived(snapshot ?? machine.manifest);
    const opened = $derived(snapshot ? undefined : running.openedOf(machine));
    const startText = $derived(snapshot ? 'Restore' : opened ? 'Resume' : 'Start');
    const date = (time: number) => new Date(time * 1000).toLocaleDateString(undefined, { dateStyle: 'long' });

    let screenshot = $state<string>();
    let hovered = $state(false);

    // A running machine shows its current screen
    $effect(() => {
        if (opened?.picture) return void (screenshot = opened.picture);
        let url = '', gone = false;
        library.screenshot(machine, snapshot).then((result) => {
            url = result;
            if (gone) URL.revokeObjectURL(url); else screenshot = url;
        });
        return () => { gone = true; if (url.startsWith('blob:')) URL.revokeObjectURL(url); };
    });
</script>

{#if screenshot}
    <img src={screenshot} alt="" class="absolute inset-0 size-full object-cover" in:fade={{ duration: 800 }}>
{:else if screenshot === ''}
    <div class="absolute inset-0 flex items-center justify-center pb-24" in:fade={{ duration: 800 }}>
        <img src={engines[machine.manifest.platform]} alt="" class="w-[65%] max-w-160 object-contain">
    </div>
{/if}

{#if actions.showInfo}
    <HubInfo {machine} {snapshot} />
{:else if meta?.description && !snapshot}
    <div class="absolute inset-0 bg-linear-to-r from-black/80 from-20% via-black/70 via-50% to-transparent"></div>
    <div class="font-showcase absolute inset-x-0 top-0 bottom-28 overflow-y-auto p-8 select-text max-sm:p-4">
        <h1 class="font-showcase-title text-[64px] leading-none text-[#cce5ff] max-sm:text-[40px]">{machine.manifest.name}</h1>
        <p class="text-huge mt-1 mb-4 font-bold text-white">{meta.author ?? ''}</p>
        <p class="text-huge max-w-[60%] text-[#cccccc] max-sm:max-w-none max-sm:text-[16px]">{meta.description}</p>
    </div>
{/if}

<!-- The panel at the bottom (see HubPreviewInfo.qml) -->
{#snippet arrow(delta: 1 | -1)}
    <button aria-label={(delta > 0 ? 'Next ' : 'Previous ') + (snapshot ? 'Snapshot' : 'Machine')} disabled={!library.neighbor(delta)}
            class="flex size-8 items-center justify-center transition-transform not-disabled:hover:scale-120 disabled:opacity-30"
            onclick={() => library.step(delta)}><SuSymbol symbol={delta > 0 ? 'caret-right' : 'caret-left'} size={28} /></button>
{/snippet}

<div class="absolute inset-x-[7.5%] bottom-4 flex h-20 gap-2 text-white max-sm:inset-x-3">
    <!-- A link, so that it can be opened in a new tab -->
    <a href={snapshot ? snapshotKey(machine, snapshot) : machine.key} aria-label={startText} title={startText} draggable="false" class="overlay-box group flex w-20 shrink-0 items-center justify-center" 
       onclick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); actions.start(machine, snapshot); }}>
        <span class="flex transition-transform group-hover:scale-105"><SuSymbol symbol={snapshot || opened ? 'play-circle' : 'power'} size={64} /></span>
    </a>
    <div class="overlay-box flex min-w-0 flex-1 flex-col justify-center px-3 text-[16px]">
        <div class="flex items-center">
            {@render arrow(-1)}
            <span class="min-w-0 flex-1 truncate text-center font-bold">{name}</span>
            {@render arrow(1)}
        </div>
        <div class="border-t border-white/20 pt-0.5 text-center text-white/80" role="presentation"
             onpointerenter={() => hovered = true} onpointerleave={() => hovered = false}>
            {hovered ? `Modified on ${date(modified)}` : `Created on ${date(created)}`}
        </div>
    </div>
</div>
