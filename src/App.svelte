<!-- Selects the view that belongs to the address of the page -->
<script lang="ts">
    import { untrack } from 'svelte';
    import { router } from './router.svelte';
    import { library } from './hub/library.svelte';
    import HubWindow from './hub/HubWindow.svelte';
    import SiAmWindow from './amiga/SiAmWindow.svelte';
    import SiC64Window from './c64/SiC64Window.svelte';
    import Si2600Window from './atari/Si2600Window.svelte';

    let ready = $state(false);
    library.ready.then(() => ready = true);

    const view = $derived(router.parts[0]);
    const isMachine = $derived(view === 'machine' || view === 'showcase');
    const keyOf = (parts: string[]) => '#/' + parts.map(encodeURIComponent).join('/');
    const key = $derived(keyOf(router.parts));

    // Doesn't depend on the library, because a running machine must not be replaced when the library changes
    const machine = $derived.by(() => {
        const key = keyOf(router.parts.slice(0, 2));
        if (!ready || !isMachine) return undefined;
        return untrack(() => library.find(key));
    });

    // The snapshot that is restored when the machine starts
    const snapshot = $derived(machine && router.parts[2] ? untrack(() => library.findSnapshot(machine, key)) : undefined);
    const missing = $derived(isMachine && (!machine || !!router.parts[2] && !snapshot));

    // Go to the hub if the machine or the snapshot doesn't exist
    $effect(() => {
        if (ready && missing) {
            library.error = `This ${machine ? 'snapshot' : 'machine'} is not available in this browser.`;
            router.open('#/');
        }
    });

    // Select the item the user returns from
    $effect(() => {
        if (machine && !missing) library.selected = key;
    });
</script>

{#if view === 'amiga'}
    <SiAmWindow />
{:else if view === 'c64'}
    <SiC64Window />
{:else if view === 'atari'}
    <Si2600Window />
{:else if !isMachine}
    <HubWindow />
{:else if machine && !missing}
    {#key key}
        {#if machine.manifest.platform === 'C64'}
            <SiC64Window {machine} {snapshot} />
        {:else if machine.manifest.platform === 'ATARI2600'}
            <Si2600Window {machine} {snapshot} />
        {:else}
            <SiAmWindow {machine} {snapshot} />
        {/if}
    {/key}
{/if}
