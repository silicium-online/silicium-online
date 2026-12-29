<!-- A sheet with a virtual keyboard. It slides down from the top edge of the screen (see KeyboardSheet.qml).
     On a narrow page, it is placed below the screen and doesn't cover it. -->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import { slide } from 'svelte/transition';

    let { docked, children }: { docked: boolean, children: Snippet } = $props();
</script>

<!-- The keys must not take the focus. Otherwise, Space and Return would press them. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div role="group" aria-label="Virtual Keyboard" onmousedown={(e) => e.preventDefault()} oncontextmenu={(e) => e.preventDefault()}
     transition:slide={{ duration: docked ? 0 : 300 }}
     class="bg-background border-background-border text-primary z-10 flex shrink-0 touch-manipulation flex-col items-center
            {docked ? 'gap-1 border-t p-1.5' : 'absolute top-0 left-1/2 -translate-x-1/2 gap-3 rounded-b-su border border-t-0 p-4 shadow-2xl'}">
    {@render children()}
</div>
