<!-- A page with the power button and a menu that restores the factory settings of the given options -->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import SuSettingsPage from '../../sulfur/SuSettingsPage.svelte';
    import type { MenuItem } from '../../sulfur/menu';
    import ConfigLock from '../../emulator/ConfigLock.svelte';
    import type { Option } from '../atari.svelte';
    import { useAtari } from '../context';

    const { atari } = useAtari();

    let { heading, options, children }: { heading: string, options: readonly Option[], children: Snippet } = $props();

    const items: MenuItem[] = [{ text: 'Restore factory defaults', action: () => atari.setOptions(atari.defaults(options)) }];
</script>

<SuSettingsPage {heading} {items}>
    {#snippet accessory()}<ConfigLock locked={false} on={atari.poweredOn} onclick={() => atari.powerOnOrOff()} />{/snippet}
    {@render children()}
</SuSettingsPage>
