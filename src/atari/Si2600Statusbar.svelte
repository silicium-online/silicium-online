<script lang="ts">
    import SuBarGauge from '../sulfur/SuBarGauge.svelte';
    import SuSymbol from '../sulfur/SuSymbol.svelte';
    import { audio } from '../emulator/audio.svelte';
    import { useAtari } from './context';
    import cartridge from '../assets/cartridge.png';
    import warpOn from '../assets/warp-on.png';
    import hourglass from '../assets/hourglass.png';

    const { atari } = useAtari();

    const running = $derived(atari.poweredOn && !atari.paused);
    const { inserted, title, type } = $derived(atari.cartridge);
</script>

{#snippet icon(source: string)}
    <!-- The images are only used as masks, like the icons of Qt -->
    <span class="bg-tertiary size-4 shrink-0" style:mask="url({source}) center / contain no-repeat"></span>
{/snippet}

<div class="text-secondary text-small flex h-6.5 items-center gap-2 px-2">
    {#if inserted}
        <div class="flex items-center gap-1" {title}>{@render icon(cartridge)}{type}</div>
    {:else}
        No cartridge
    {/if}
    <span>{atari.standard}</span>
    {#if atari.blackWhite}<span title="Black and White" class="flex"><SuSymbol symbol="circle-half" size={16} /></span>{/if}
    {#if audio.silent && atari.poweredOn}
        <button class="flex items-center gap-1" onclick={() => audio.unblock()}>
            <SuSymbol symbol="speaker-slash" size={18} />Click for sound
        </button>
    {/if}
    <div class="min-w-0 flex-1 truncate" role="status">{atari.message}</div>
    {#if running}
        <span class="text-tiny text-right tabular-nums">{atari.mhz.toFixed(2)} MHz</span>
        <button aria-label="Toggle Warp Mode" class="flex" onclick={() => atari.toggleWarp()}>{@render icon(atari.warping ? warpOn : hourglass)}</button>
        <div class="max-sm:hidden"><SuBarGauge value={atari.mhz} max={2} /></div>
    {/if}
</div>
