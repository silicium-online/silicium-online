<script lang="ts">
    let { value, max = 1, segments = 16 }: { value: number, max?: number, segments?: number } = $props();

    const pos = $derived(Math.max(0, Math.min(1, value / max)));

    // Red, yellow, green, yellow, red
    const colors = [[153, 0, 0], [204, 204, 0], [0, 153, 0], [204, 204, 0], [153, 0, 0]];
    const color = $derived.by(() => {
        const i = Math.min(3, Math.floor(4 * pos)), t = 4 * pos - i;
        return `rgb(${colors[i].map((c, k) => Math.round(c + (colors[i + 1][k] - c) * t)).join(' ')})`;
    });
</script>

<div class="flex h-3.5 w-16 gap-0.5" aria-hidden="true">
    {#each { length: segments }, i}
        <div class="bg-tertiary/10 flex-1 rounded-[2px]" style:background={i < Math.round(pos * segments) ? color : undefined}></div>
    {/each}
</div>
