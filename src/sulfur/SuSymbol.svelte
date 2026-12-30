<script lang="ts">
    import { icons, type Icon } from './icons';

    let { symbol, size = 20, angle = 0 }: { symbol: Icon, size?: number, angle?: number } = $props();
</script>

<span class="font-icons inline-flex shrink-0 items-center justify-center leading-none" aria-hidden="true"
      style:width="{size}px" style:height="{size}px" style:font-size="{size * 0.8}px" style:rotate={angle ? `${angle}deg` : undefined}>{icons[symbol]}</span>
