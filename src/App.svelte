<!-- Selects the view that belongs to the address of the page. A running machine remains in the background while the hub is shown. -->
<script lang="ts">
    import { running } from './running.svelte';
    import { library } from './hub/library.svelte';
    import SuDialog from './sulfur/SuDialog.svelte';
    import HubWindow from './hub/HubWindow.svelte';
    import SiAmWindow from './amiga/SiAmWindow.svelte';
    import SiC64Window from './c64/SiC64Window.svelte';
    import Si2600Window from './atari/Si2600Window.svelte';
    import help from './assets/help.png';

    const windows = { AMIGA: SiAmWindow, C64: SiC64Window, ATARI2600: Si2600Window };

    const { opened, isVisible } = $derived(running);
    const EmulatorWindow = $derived(windows[opened?.platform ?? 'AMIGA']);

    // The machine may have been renamed in the meantime
    const machine = $derived(isVisible && opened?.machine ? library.find(opened.machine.key) ?? opened.machine : undefined);
</script>

<svelte:head><title>{machine ? `${machine.manifest.name} - ` : ''}Silicium Online</title></svelte:head>

{#if running.showsHub}
    <HubWindow />
{/if}
{#if opened}
    {#key opened.id}
        <EmulatorWindow machine={opened.machine} snapshot={opened.snapshot} visible={isVisible} />
    {/key}
{/if}

{#if library.error}
    <SuDialog title="Something went wrong" text={library.error} image={help} onclose={() => library.error = ''} />
{/if}
