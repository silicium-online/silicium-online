<!-- Combines buttons in a bar. They share a single frame. -->
<script lang="ts">
    import type { Snippet } from 'svelte';

    let { children }: { children: Snippet } = $props();
</script>

<div class="su-bezel su-fill divide-widget-border flex divide-x">
    {@render children()}
</div>
