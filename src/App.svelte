<!-- Selects the view that belongs to the address of the page -->
<script lang="ts">
    import { untrack } from 'svelte';
    import { router } from './router.svelte';
    import { canStart, library } from './hub/library.svelte';
    import HubWindow from './hub/HubWindow.svelte';
    import SiAmWindow from './amiga/SiAmWindow.svelte';

    let ready = $state(false);
    library.ready.then(() => ready = true);

    const view = $derived(router.parts[0]);
    const isMachine = $derived(view === 'machine' || view === 'showcase');

    // Doesn't depend on the library, because a running machine must not be replaced when the library changes
    const machine = $derived.by(() => {
        const key = '#/' + router.parts.map(encodeURIComponent).join('/');
        if (!ready || !isMachine) return undefined;
        const result = untrack(() => library.find(key));
        return result && canStart(result) ? result : undefined;
    });

    // Go to the hub if the machine doesn't exist
    $effect(() => {
        if (ready && isMachine && !machine) {
            library.error = 'This machine is not available in this browser.';
            router.open('#/');
        }
    });

    // Select the machine the user returns from
    $effect(() => {
        if (machine) library.selected = machine.key;
    });
</script>

{#if view === 'amiga'}
    <SiAmWindow />
{:else if !isMachine}
    <HubWindow />
{:else if machine}
    {#key machine}<SiAmWindow {machine} />{/key}
{/if}
