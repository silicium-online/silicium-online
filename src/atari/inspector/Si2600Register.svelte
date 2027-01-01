<!-- A register of the TIA with the buttons that guard it (see Si2600TIAGuards.qml). Registers without a value are shown as a light. -->
<script lang="ts">
    import SuSymbol from '../../sulfur/SuSymbol.svelte';
    import SiLight from '../../emulator/inspector/SiLight.svelte';
    import SiValue from '../../emulator/inspector/SiValue.svelte';
    import { useAtari } from '../context';
    import Si2600ColorWell from './Si2600ColorWell.svelte';
    import { registers, type Register } from './registers';

    let { name, kind = 'value' }: { name: Register, kind?: 'value' | 'color' | 'strobe' } = $props();

    const { inspector } = useAtari().atari;
    const nr = $derived(registers.indexOf(name));
    const value = $derived(inspector.tia.registers[nr]);
    const { locked, watched } = $derived(inspector.tia.guards[nr]);
</script>

<div class="flex items-center gap-1">
    <div class="min-w-0 flex-1">
        {#if kind === 'strobe'}<SiLight {name} on={value !== 0} small />{:else}<SiValue {name} {value} small />{/if}
    </div>
    {#if kind === 'color'}<Si2600ColorWell {name} color={value >> 1} onselect={(color) => inspector.setColor(nr, color)} />{/if}
    <button aria-label="Protect {name}" title="Protect {name} from being written" aria-pressed={locked} onclick={() => inspector.toggleLock(nr)}
            class="flex shrink-0 {locked ? 'text-accent' : 'text-disabled hover:text-primary'}"><SuSymbol symbol={locked ? 'lock' : 'lock-open'} size={14} /></button>
    <button aria-label="Watch {name}" title="Pause when {name} is written" aria-pressed={watched} onclick={() => inspector.toggleWatch(nr)}
            class="flex shrink-0 {watched ? 'text-accent' : 'text-disabled hover:text-primary'}"><SuSymbol symbol={watched ? 'eye' : 'eye-slash'} size={14} /></button>
</div>
