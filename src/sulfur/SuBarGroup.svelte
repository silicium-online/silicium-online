<!-- Combines buttons in a bar. They share a single frame, which is not shown if the bar has small icons. -->
<script lang="ts">
    import type { Snippet } from 'svelte';

    let { children }: { children: Snippet } = $props();
</script>

<div class="su-bezel su-fill divide-widget-border small:border-transparent small:bg-none small:shadow-none small:divide-x-0 flex divide-x">
    {@render children()}
</div>
