<!-- The controls at the lower edge of the player -->
<script lang="ts">
    import { fade } from 'svelte/transition';
    import { audio } from '../emulator/audio.svelte';
    import type { Icon } from '../sulfur/icons';
    import SuSymbol from '../sulfur/SuSymbol.svelte';
    import { volume } from './volume.svelte';

    let { isRunning, fullscreen, link, onrun, onreset, onkeys, onfullscreen, onleave }: {
        isRunning: boolean, fullscreen: boolean,
        link: string,                           // Leads to the same program in Silicium Online
        onrun: () => void, onreset: () => void, onkeys: () => void, onfullscreen: () => void,
        onleave: () => void                     // The user has followed the link
    } = $props();

    // The keys belong to the machine again as soon as a control has done its job. Keyboard users keep their position.
    function onclick(e: MouseEvent, action: () => void) {
        if (e.detail > 0) (e.currentTarget as HTMLElement).blur();
        action();
    }

    const style = 'flex size-9 shrink-0 items-center justify-center rounded-su text-white/90 outline-none hover:bg-white/20 hover:text-white focus-visible:ring-2';
</script>

{#snippet button(symbol: Icon, name: string, action: () => void)}
    <button class={style} title={name} aria-label={name} onclick={(e) => onclick(e, action)}><SuSymbol {symbol} size={28} /></button>
{/snippet}

<div class="absolute inset-x-0 bottom-0 z-30 flex items-center gap-1 bg-linear-to-t from-black/90 to-transparent px-2 pt-8 pb-2" transition:fade={{ duration: 200 }}>
    {@render button(isRunning ? 'pause' : 'play', isRunning ? 'Pause' : 'Play', onrun)}
    {@render button('arrow-counter-clockwise', 'Reset', onreset)}
    {@render button(volume.muted || audio.silent ? 'speaker-slash' : 'speaker-high', volume.muted ? 'Sound on' : 'Sound off', () => volume.toggle())}
    <input type="range" class="su-slider h-4.5 w-20 max-[360px]:hidden" style:--pos={volume.level} style:--su-accent="#fff" style:--su-inset-border="#ffffff50" aria-label="Volume" min="0" max="100" value={100 * volume.level}
           oninput={(e) => volume.set(Number(e.currentTarget.value) / 100)} onpointerup={(e) => e.currentTarget.blur()}>
    <span class="flex-1"></span>
    {@render button('joystick', 'Show the keys of the joystick', onkeys)}
    <a class={style} href={link} target="_blank" title="Open in Silicium Online" aria-label="Open in Silicium Online" onclick={(e) => onclick(e, onleave)}><SuSymbol symbol="arrow-square-out" size={28} /></a>
    {#if document.fullscreenEnabled}{@render button(fullscreen ? 'corners-in' : 'corners-out', fullscreen ? 'Leave full screen' : 'Full screen', onfullscreen)}{/if}
</div>
