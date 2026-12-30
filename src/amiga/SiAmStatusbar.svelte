<script lang="ts">
    import SuBarGauge from '../sulfur/SuBarGauge.svelte';
    import SuSymbol from '../sulfur/SuSymbol.svelte';
    import { audio } from '../emulator/audio.svelte';
    import type { Drive } from './amiga.svelte';
    import { useAmiga } from './context';
    import ledRed from '../assets/led-red.png';
    import ledGreen from '../assets/led-green.png';
    import ledGray from '../assets/led-gray.png';
    import ledBlack from '../assets/led-black.png';
    import disk35 from '../assets/disk-35.png';
    import disk35wp from '../assets/disk-35-wp.png';
    import warpOn from '../assets/warp-on.png';
    import hourglass from '../assets/hourglass.png';

    const { amiga } = useAmiga();

    // Red on write, green while the motor runs, otherwise gray
    const led = (drive: Drive) => drive.writing ? ledRed : drive.motor ? ledGreen : ledGray;
</script>

{#snippet icon(source: string)}
    <!-- The images are only used as masks, like the icons of Qt -->
    <span class="bg-tertiary size-4" style:mask="url({source}) center / contain no-repeat"></span>
{/snippet}

<div class="flex h-6.5 items-center gap-2 px-2">
    <img src={amiga.powerLed === 2 ? ledRed : amiga.powerLed === 1 ? ledBlack : ledGray} alt="Power LED" class="h-3 opacity-70">
    {#each amiga.drives as drive, i}
        {#if drive.connected}<div class="flex items-center gap-1" title={drive.hasDisk ? drive.name : undefined}>
            <img src={led(drive)} alt="Drive df{i}" class="h-3 opacity-70">
            <span class="text-tertiary text-small w-5 text-center">{drive.track}</span>
            {#if drive.hasDisk}{@render icon(drive.protected ? disk35wp : disk35)}{/if}
        </div>{/if}
    {/each}
    {#if audio.silent && amiga.poweredOn}
        <button class="text-secondary flex items-center gap-1" onclick={() => audio.unblock()}>
            <SuSymbol symbol="speaker-slash" size={18} /><span class="text-small">Click for sound</span>
        </button>
    {/if}
    <div class="text-secondary text-small min-w-0 flex-1 truncate" role="status">{amiga.message}</div>
    {#if amiga.poweredOn && !amiga.paused}
        <span class="text-secondary text-tiny text-right tabular-nums">{amiga.mhz.toFixed(2)} MHz</span>
        <button aria-label="Toggle Warp Mode" class="flex" onclick={() => amiga.toggleWarp()}>{@render icon(amiga.warping ? warpOn : hourglass)}</button>
        <div class="max-sm:hidden"><SuBarGauge value={amiga.mhz} max={14} /></div>
    {/if}
</div>
