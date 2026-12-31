<script lang="ts">
    import { icons, type Icon } from './icons';

    // The default size can be changed with the variable --symbol-size
    let { symbol, size, angle = 0 }: { symbol: Icon, size?: number, angle?: number } = $props();

    const length = $derived(size ? `${size}px` : 'var(--symbol-size, 20px)');
</script>

<!-- Without 'antialiased', macOS makes some lines thicker and others thinner, depending on the direction they are drawn in the font -->
<span class="font-icons antialiased inline-flex shrink-0 items-center justify-center leading-none" aria-hidden="true"
      style:width={length} style:height={length} style:font-size="calc(0.8 * {length})" style:rotate={angle ? `${angle}deg` : undefined}>{icons[symbol]}</span>
