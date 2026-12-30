<!-- A page with the power button and a menu that restores the factory settings of the given options -->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import SuSettingsPage from '../../sulfur/SuSettingsPage.svelte';
    import type { MenuItem } from '../../sulfur/menu';
    import ConfigLock from '../../emulator/ConfigLock.svelte';
    import type { Option } from '../c64.svelte';
    import { useC64 } from '../context';

    const { c64 } = useC64();

    let { heading, options, extraItems = [], children }: { heading: string, options: readonly Option[], extraItems?: MenuItem[], children: Snippet } = $props();

    // A drive without a ROM can't be connected
    function restore() {
        const values = c64.defaults(options);
        if (!c64.roms.C64_VC1541) delete values['DRV.CONNECT:0'], delete values['DRV.CONNECT:1'];
        c64.setOptions(values);
    }
    const items = $derived<MenuItem[]>([...extraItems, { text: 'Restore factory defaults', action: restore }]);
</script>

<SuSettingsPage {heading} {items}>
    {#snippet accessory()}<ConfigLock locked={false} on={c64.poweredOn} onclick={() => c64.powerOnOrOff()} />{/snippet}
    {@render children()}
</SuSettingsPage>
