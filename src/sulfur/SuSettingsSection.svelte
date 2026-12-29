<!-- A group of settings with a header (ConfigSection) -->
<script lang="ts">
    import type { Snippet } from 'svelte';

    let { header, children }: { header: string, children: Snippet } = $props();
</script>

<section class="max-w-80 min-w-0 p-3">
    <h3 class="text-tertiary mb-2 font-bold">{header}</h3>
    <div class="flex flex-col gap-4">{@render children()}</div>
</section>
