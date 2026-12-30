<script lang="ts">
    import SuBarGauge from '../sulfur/SuBarGauge.svelte';
    import SuSymbol from '../sulfur/SuSymbol.svelte';
    import { audio } from '../emulator/audio.svelte';
    import { useC64 } from './context';
    import ledRed from '../assets/led-round-red.png';
    import ledGreen from '../assets/led-round-green.png';
    import ledGray from '../assets/led-round-gray.png';
    import disk525 from '../assets/disk-525.png';
    import disk525wp from '../assets/disk-525-wp.png';
    import tape from '../assets/tape.png';
    import cartridge from '../assets/cartridge.png';
    import warpOn from '../assets/warp-on.png';
    import hourglass from '../assets/hourglass.png';

    const { c64 } = useC64();

    const running = $derived(c64.poweredOn && !c64.paused);
</script>

{#snippet icon(source: string)}
    <!-- The images are only used as masks, like the icons of Qt -->
    <span class="bg-tertiary size-4 shrink-0" style:mask="url({source}) center / contain no-repeat"></span>
{/snippet}

{#snippet spinner(active: boolean)}
    <span class="size-3.5 shrink-0 {active ? 'border-tertiary/30 border-t-tertiary animate-spin rounded-full border-2' : ''}"></span>
{/snippet}

<div class="flex h-6.5 items-center gap-2 px-2">
    {#each c64.drives as drive, i}
        {#if drive.connected}<div class="flex items-center gap-1" title={drive.hasDisk ? drive.name : undefined}>
            <img src={drive.red ? ledRed : ledGray} alt="Drive {8 + i} red LED" class="size-4">
            <img src={drive.green ? ledGreen : ledGray} alt="Drive {8 + i} green LED" class="size-4">
            <span class="text-tertiary text-small w-5 text-center">{drive.track}</span>
            {#if drive.hasDisk}{@render icon(drive.protected ? disk525wp : disk525)}{/if}
            {@render spinner(running && drive.spinning)}
        </div>{/if}
    {/each}
    {#if c64.tape.connected && c64.tape.inserted}
        <div class="flex items-center gap-1">
            <span class="text-secondary text-tiny tabular-nums">{String(c64.tape.counter).padStart(3, '0')}</span>
            {@render icon(tape)}
            {@render spinner(running && c64.tape.playing && c64.tape.motor)}
        </div>
    {/if}
    {#if c64.hasCartridge}{@render icon(cartridge)}{/if}
    {#if audio.silent && c64.poweredOn}
        <button class="text-secondary flex items-center gap-1" onclick={() => audio.unblock()}>
            <SuSymbol symbol="speaker-slash" size={18} /><span class="text-small">Click for sound</span>
        </button>
    {/if}
    <div class="text-secondary text-small min-w-0 flex-1 truncate" role="status">{c64.message}</div>
    {#if running}
        <span class="text-secondary text-tiny text-right tabular-nums">{c64.mhz.toFixed(2)} MHz</span>
        <button aria-label="Toggle Warp Mode" class="flex" onclick={() => c64.toggleWarp()}>{@render icon(c64.warping ? warpOn : hourglass)}</button>
        <div class="max-sm:hidden"><SuBarGauge value={c64.mhz} max={2} /></div>
    {/if}
</div>
