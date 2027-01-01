<!-- A part of an inspector (see SiBox.qml) -->
<script lang="ts">
    import type { Snippet } from 'svelte';

    let { title, tabs, controls, children, class: extra = '' }: {
        title: string, controls?: Snippet, children: Snippet, class?: string,
        tabs?: Snippet                      // Placed at the same position, whatever the title is
    } = $props();
</script>

<section aria-label={title} class="bg-surface flex min-h-0 min-w-0 flex-col gap-1.5 rounded-su p-2 {extra}">
    <div class="flex h-5.5 shrink-0 items-center gap-2">
        <h3 class="truncate font-bold {tabs ? 'w-20 shrink-0' : ''}">{title}</h3>
        {@render tabs?.()}
        <div class="ml-auto flex min-w-0">{@render controls?.()}</div>
    </div>
    {@render children()}
</section>
