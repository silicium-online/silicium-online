<!-- Shown while no machine is selected (see HubSplashScreen.qml). Offers the most common tasks. -->
<script lang="ts">
    import SuBarGroup from '../sulfur/SuBarGroup.svelte';
    import SuBarButton from '../sulfur/SuBarButton.svelte';
    import type { Icon } from '../sulfur/icons';
    import { actions } from './HubActions.svelte';
    import logo from '../assets/logo.png';

    const tasks: { symbol: Icon, text: string, action: () => void }[] = [
        { symbol: 'plus', text: 'Create a new virtual machine', action: () => actions.createMachine() },
        { symbol: 'folder-open', text: 'Open a file from this computer', action: () => actions.chooseMedia() }
    ];
</script>

<div class="absolute inset-0 overflow-y-auto text-white">
    <div class="flex min-h-full flex-col items-center justify-center gap-6 p-6 text-center">
        <img src={logo} alt="Silicium" class="max-h-[40dvh] w-1/2 max-w-120 object-contain">
        <p class="text-large text-white/80">Choose a machine, or drop a disk, program, tape, cartridge, or virtual machine here.</p>
        <div class="text-large divide-y divide-white/20 border-y border-white/20">
            {#each tasks as { symbol, text, action } (symbol)}
                <div class="flex items-center gap-3 px-2 py-2">
                    <div data-toolbar="large" class="text-primary"><SuBarGroup><SuBarButton {symbol} {text} tooltip={false} onclick={action} /></SuBarGroup></div>
                    <button tabindex="-1" class="flex-1 text-left" onclick={action}>{text}</button>
                </div>
            {/each}
        </div>
        <div class="text-small flex flex-col gap-1 text-white/60">
            <p>Free software. No cookies. No tracking. No ads. No accounts.</p>
            <p>Your files stay on this computer.</p>
        </div>
    </div>
</div>
