<!-- The dialogs of the hub. They may also appear while an emulator is visible, because the sidebar is always there. -->
<script lang="ts">
    import AboutDialog from '../AboutDialog.svelte';
    import SuDialog from '../sulfur/SuDialog.svelte';
    import HubEmbed from './HubEmbed.svelte';
    import HubImpressum from './HubImpressum.svelte';
    import PrefWindow from './settings/PrefWindow.svelte';
    import { running } from '../running.svelte';
    import { library } from './library.svelte';
    import { actions } from './HubActions.svelte';
    import { snapshotName } from './rvm';
    import help from '../assets/help.png';
    import icon from '../assets/app-si.png';
</script>

{#if actions.showSettings}
    <PrefWindow />
{/if}

{#if library.error}
    <SuDialog title="Something went wrong" text={library.error} image={help} onclose={() => library.error = ''} />
{:else if actions.deleting}
    <SuDialog title="Delete {actions.deleting.manifest.name}?" text="The machine, its disks, and its snapshots will be deleted. This can't be undone." image={help}
              okLabel="Delete" cancelable onaccept={running.remove.bind(running, actions.deleting)} onclose={() => actions.deleting = null} />
{:else if actions.deletingSnapshot}
    <SuDialog title="Delete {snapshotName(actions.deletingSnapshot.snapshot)}?" text="The snapshot will be deleted. This can't be undone." image={help}
              okLabel="Delete" cancelable onaccept={library.removeSnapshot.bind(library, actions.deletingSnapshot.machine, actions.deletingSnapshot.snapshot)}
              onclose={() => actions.deletingSnapshot = null} />
{:else if actions.embedding}
    <HubEmbed machine={actions.embedding} onclose={() => actions.embedding = null} />
{:else if actions.showAbout}
    <AboutDialog image={icon} subtitle="C64, Amiga, and Atari 2600 Virtual Machines" onclose={() => actions.showAbout = false} />
{:else if actions.showImpressum}
    <HubImpressum onclose={() => actions.showImpressum = false} />
{/if}
