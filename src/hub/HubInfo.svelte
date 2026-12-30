<!-- Tells more about the selected machine or snapshot (see HubInfo.qml). It is shown on top of the screenshot,
     or on top of the screen if the machine is running. -->
<script lang="ts">
    import { fade } from 'svelte/transition';
    import { running } from '../running.svelte';
    import { machineDetails, report, snapshotDetails, storageDetails, type Details, type Row } from './details';
    import { library, type Machine } from './library.svelte';
    import type { Snapshot } from './rvm';

    let { machine, snapshot, fills = false }: {
        machine: Machine, snapshot?: Snapshot,
        fills?: boolean                     // There is no panel at the bottom
    } = $props();

    let details = $state.raw<Details>();
    let storage = $state.raw<Row[]>([]);
    let error = $state('');
    let copied = $state(false);

    // The machine is replaced if it is saved
    $effect(() => {
        let gone = false;
        Promise.all([snapshot ? snapshotDetails(machine, snapshot) : machineDetails(machine), storageDetails()]).then((result) => {
            if (gone) return;
            [details, storage] = result;
            error = '';
        }).catch((e: Error) => { if (!gone) error = e.message; });
        return () => { gone = true; };
    });

    $effect(() => {
        if (!copied) return;
        const timer = setTimeout(() => copied = false, 2000);
        return () => clearTimeout(timer);
    });

    async function copy() {
        try {
            await navigator.clipboard.writeText(report(details!, storage));
            copied = true;
        } catch {
            library.error = 'The browser does not allow the page to use the clipboard.';
        }
    }
</script>

{#snippet section(title: string, rows: Row[])}
    <h2 class="text-huge mt-6 border-b border-white/20 pb-2 text-center font-bold first:mt-0">{title}</h2>
    <dl class="text-large mt-3 grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-3 gap-y-1.5 font-bold">
        {#each rows as [name, value]}
            <dt class="text-right text-white/70">{name}:</dt>
            <dd class="wrap-anywhere whitespace-pre-line select-text">{value}</dd>
        {/each}
    </dl>
{/snippet}

<div class="absolute inset-0 bg-black/80"></div>
<!-- svelte-ignore a11y_no_noninteractive_tabindex (makes the text scrollable with the keyboard) -->
<div tabindex="0" role="region" aria-label="Info" class="absolute inset-x-0 top-0 {fills ? 'bottom-0' : 'bottom-28'} overflow-y-auto p-6 text-white outline-none max-sm:p-4">
    {#if error}
        <p class="text-large text-center">{error}</p>
    {:else if details}
        <div class="mx-auto max-w-160" in:fade={{ duration: 200 }}>
            {@render section(snapshot ? 'Snapshot' : 'Virtual Machine', details.rows)}
            {#if !snapshot && running.is(machine)}
                <p class="text-small mt-3 text-center text-white/70">The machine is open. This is what has been saved so far.</p>
            {/if}
            {@render section('Browser Storage', storage)}
            <div class="mt-6 text-center">
                <button class="overlay-box px-4 py-1.5" onclick={copy}>{copied ? 'Copied' : 'Copy for a Bug Report'}</button>
            </div>
        </div>
    {/if}
</div>
