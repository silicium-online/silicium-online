<!-- Shown while no machine is selected (see HubSplashScreen.qml). Offers the most common tasks. -->
<script lang="ts">
    import SuBarGroup from '../sulfur/SuBarGroup.svelte';
    import SuBarButton from '../sulfur/SuBarButton.svelte';
    import SuSymbol from '../sulfur/SuSymbol.svelte';
    import type { Icon } from '../sulfur/icons';
    import { actions } from './HubActions.svelte';
    import logo from '../assets/logo.png';

    const tasks: { symbol: Icon, text: string, action: () => void }[] = [
        { symbol: 'plus', text: 'Create a new virtual machine', action: () => actions.createMachine() },
        { symbol: 'folder-open', text: 'Open a file from this computer', action: () => actions.chooseMedia() }
    ];

    const row = 'flex items-center gap-3 border-b border-white/20 px-2 py-2';
</script>

{#snippet link(url: string, name: string)}<a href={url} target="_blank" rel="noopener" class="text-white underline">{name}</a>{/snippet}

<div class="absolute inset-0 overflow-y-auto text-white">
    <div class="flex min-h-full flex-col items-center justify-center gap-6 p-6 text-center">
        <img src={logo} alt="Silicium" class="max-h-[40dvh] w-1/2 max-w-120 object-contain">
        <p class="text-[14px] text-white/60">Welcome to the world of friendly emulation.</p>
        <!-- Only shown on phones and tablets -->
        <p class="hidden max-w-100 rounded-su border border-white/30 bg-black/40 px-4 py-3 text-white/80 [@media(hover:none)_and_(pointer:coarse)]:block">
            Silicium Online is made for desktop browsers. On phones and tablets, try
            {@render link('https://vamigaweb.github.io', 'vAmigaWeb')} or {@render link('https://vc64web.github.io', 'vc64web')}.
        </p>
        <div class="text-large border-t border-white/20">
            {#each tasks as { symbol, text, action } (symbol)}
                <div class={row}>
                    <div data-toolbar="large" class="text-primary"><SuBarGroup><SuBarButton {symbol} {text} tooltip={false} onclick={action} /></SuBarGroup></div>
                    <button tabindex="-1" class="flex-1 text-left" onclick={action}>{text}</button>
                </div>
            {/each}

            <!-- The dashed frame is as large as a button. Files can't be dropped on touch screens. -->
            <div class="{row} [@media(hover:none)]:hidden">
                <div class="flex h-6 w-8 shrink-0 items-center justify-center rounded-su border border-dashed border-white/60 text-white/60">
                    <SuSymbol symbol="file-arrow-down" />
                </div>
                <span class="flex-1 text-left">Drop a disk, program, tape, or cartridge here</span>
            </div>
        </div>
        <div class="text-small flex flex-col gap-1 text-white/60">
            <p>Free software. No cookies. No tracking. No ads. No accounts.</p>
            <p>Your files stay on this computer.</p>
        </div>
    </div>
</div>
