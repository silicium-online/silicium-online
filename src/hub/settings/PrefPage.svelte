<!-- A page with a menu that restores the defaults (see PrefPage.qml) -->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import SuSettingsPage from '../../sulfur/SuSettingsPage.svelte';
    import { preferences, type Group } from '../../preferences.svelte';

    let { heading, group, children }: { heading: string, group: Group, children: Snippet } = $props();

    const items = [{ text: 'Restore factory defaults', action: () => preferences.reset(group) }];
</script>

<SuSettingsPage {heading} {items} {children} />
