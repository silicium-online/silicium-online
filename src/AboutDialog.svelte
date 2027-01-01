<!-- Shows the version and the licenses. It is used by the hub and all emulators. -->
<script lang="ts">
    import SuDialog from './sulfur/SuDialog.svelte';
    import { version } from './version';

    let { image, subtitle = '', onclose }: { image: string, subtitle?: string, onclose: () => void } = $props();

    // GitHub shows these files as formatted pages
    const folder = 'https://github.com/silicium-online/silicium-online/blob/main/';
    const text = $derived(`${subtitle && subtitle + '\n'}Version ${version}\n\nCopyright (C) Dirk W. Hoffmann\n\nFree software under the GNU General Public License v3.`);
</script>

{#snippet link(file: string, text: string)}<a href="{folder}{file}" target="_blank" rel="noopener" class="underline">{text}</a>{/snippet}

<SuDialog title="Silicium Online" {text} {image} {onclose}>
    <div class="mt-2 flex flex-wrap gap-x-4 gap-y-1">{@render link('LICENSE', 'License')}{@render link('THIRD-PARTY.md', 'Third-Party Components')}</div>
</SuDialog>
