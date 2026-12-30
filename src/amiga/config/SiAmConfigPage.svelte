<!-- A page with the power button and a menu that restores the factory settings of the given options -->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import SuSettingsPage from '../../sulfur/SuSettingsPage.svelte';
    import ConfigLock from '../../emulator/ConfigLock.svelte';
    import type { Option } from '../amiga.svelte';
    import { useAmiga } from '../context';

    const { amiga, actions } = useAmiga();

    let { heading, options, locks = false, children }: { heading: string, options: readonly Option[], locks?: boolean, children: Snippet } = $props();

    // Options that are locked can't be restored while the machine is on
    const items = $derived([{ text: 'Restore factory defaults', enabled: !locks || !amiga.poweredOn,
        action: () => actions.configureDrives(amiga.defaults(options)) }]);
</script>

<SuSettingsPage {heading} {items}>
    {#snippet accessory()}<ConfigLock locked={locks && amiga.poweredOn} on={amiga.poweredOn} onclick={() => amiga.powerOnOrOff()} />{/snippet}
    {@render children()}
</SuSettingsPage>
