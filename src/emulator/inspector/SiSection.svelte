<!-- A part of a panel with a title -->
<script lang="ts">
    import type { Snippet } from 'svelte';

    let { title, children, class: extra = '' }: { title: string, children: Snippet, class?: string } = $props();
</script>

<section aria-label={title} class="flex min-w-0 flex-col gap-0.75 {extra}">
    <h3 class="border-toolbar-border text-small border-b leading-3.75 font-bold">{title}</h3>
    {@render children()}
</section>
