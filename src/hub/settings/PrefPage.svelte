<!-- A page with a menu that restores the defaults (see PrefPage.qml) -->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import SuSettingsPage from '../../sulfur/SuSettingsPage.svelte';
    import { preferences, type Group } from '../../preferences.svelte';

    // 'names' is given if the page only shows a part of the group
    let { heading, group, names, accessory, children }: {
        heading: string, group: Group, names?: string[], accessory?: Snippet, children: Snippet } = $props();

    const items = $derived([{ text: 'Restore factory defaults', action: () => preferences.reset(group, names) }]);
</script>

<SuSettingsPage {heading} {items} {accessory} {children} />
