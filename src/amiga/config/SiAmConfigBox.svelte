<!-- A group of controls with a description of the chip (SiAmConfigBox) -->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import chip from '../../assets/roms/plain.webp';

    let { title = '', subtitle = '', children }: { title?: string, subtitle?: string, children: Snippet } = $props();
</script>

<div class="flex flex-col gap-2">
    <div class="flex items-center gap-1">{@render children()}</div>
    {#if title}
        <div class="ml-21 flex items-center gap-1">
            <img src={chip} alt="" class="size-9 object-contain">
            <div class="min-w-0">
                <div>{title}</div>
                <div class="text-small text-secondary">{subtitle}</div>
            </div>
        </div>
    {/if}
</div>
