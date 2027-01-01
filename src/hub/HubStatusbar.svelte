<!-- Tells something about the app, and warns if something stored in the browser can't be read -->
<script lang="ts">
    import SuSymbol from '../sulfur/SuSymbol.svelte';
    import { preferences } from '../preferences.svelte';
    import { library } from './library.svelte';
    import { romLibrary } from './roms.svelte';
    import { actions } from './HubActions.svelte';
    import github from '../assets/github.svg';
    import impressum from '../assets/impressum.svg';
    import { version } from '../version';

    const warnings = $derived.by(() => {
        const machines = library.warning, roms = romLibrary.warning, { damaged } = romLibrary;
        return [
            ...machines && machines === roms ? [`Your machines and ROMs can't be read. ${machines}`] : [
                ...machines ? [`Your machines can't be read. ${machines}`] : [],
                ...roms ? [`Your ROMs can't be read. ${roms}`] : []
            ],
            ...damaged ? [`${damaged === 1 ? 'A ROM is' : `${damaged} ROMs are`} damaged. Add ${damaged === 1 ? 'it' : 'them'} again in the settings of a machine.`] : [],
            ...preferences.warning ? [preferences.warning] : []
        ].join(' ');
    });
</script>

{#snippet icon(url: string)}<span class="size-4 bg-current" style:mask={`url("${url}") center / contain no-repeat`}></span>{/snippet}

<div class="text-secondary text-small flex h-6.5 items-center gap-3 px-2">
    <a href="https://github.com/silicium-online/silicium-online" target="_blank" rel="noopener" title="Show the source code on GitHub"
       class="hover:text-primary flex shrink-0 items-center gap-1.5">
        {@render icon(github)}
        Silicium Online
    </a>
    <div role="status" class="flex min-w-0 flex-1 items-center gap-1">
        {#if warnings}
            <!-- There may be too little space for the whole text -->
            <button class="text-primary flex min-w-0 items-center gap-1" title={warnings} onclick={() => library.error = warnings}>
                <SuSymbol symbol="warning" size={16} /><span class="truncate">{warnings}</span>
            </button>
        {:else}
            <span class="text-tertiary truncate">Version {version}</span>
        {/if}
    </div>
    <button class="hover:text-primary flex shrink-0 items-center gap-1.5" onclick={() => actions.showImpressum = true}>
        Impressum
        {@render icon(impressum)}
    </button>
</div>
