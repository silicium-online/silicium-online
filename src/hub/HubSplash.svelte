<!-- Shown while no machine is selected (see HubSplashScreen.qml) -->
<script lang="ts">
    import SuButton from '../sulfur/SuButton.svelte';
    import { actions } from './HubActions.svelte';
    import logo from '../assets/logo.png';
</script>

<div class="absolute inset-0 flex flex-col items-center justify-center gap-6 p-6 text-center text-white">
    <img src={logo} alt="Silicium" class="max-h-1/2 w-1/2 max-w-120 object-contain">
    <p class="text-large text-white/80">Choose a machine, or drop a disk, program, tape, cartridge, or virtual machine here.</p>
    <div class="text-primary flex flex-wrap justify-center gap-3">
        <SuButton onclick={() => actions.createMachine()}>New Virtual Machine...</SuButton>
        <SuButton onclick={() => actions.chooseMedia()}>Choose a File...</SuButton>
    </div>
    <p class="text-small text-white/60">Your files stay on this computer.</p>
    <button class="text-small absolute right-3 bottom-2 text-white/60 hover:text-white" onclick={() => actions.showImpressum = true}>Impressum</button>
</div>
