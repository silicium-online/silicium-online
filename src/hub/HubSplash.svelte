<!-- Shown while no machine is selected (see HubSplashScreen.qml) -->
<script lang="ts">
    import SuButton from '../sulfur/SuButton.svelte';
    import { actions } from './HubActions.svelte';
    import logo from '../assets/logo.png';
</script>

<div class="absolute inset-0 flex flex-col items-center justify-center gap-6 p-6 text-center text-white">
    <img src={logo} alt="Silicium" class="max-h-1/2 w-1/2 max-w-120 object-contain">
    <p class="text-large text-white/80">Choose a machine, or drop an Amiga disk or a virtual machine here.</p>
    <SuButton onclick={() => actions.chooseDisks()}><span class="text-primary">Choose a Disk...</span></SuButton>
    <p class="text-small text-white/60">Your disks stay on this computer.</p>
</div>
