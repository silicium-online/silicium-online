<!-- The upper part of SiAmPortPanel.qml. The serial port has a panel of its own. -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SiLight from '../../emulator/inspector/SiLight.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiSection from '../../emulator/inspector/SiSection.svelte';
    import SiValue from '../../emulator/inspector/SiValue.svelte';
    import { useAmiga } from '../context';

    const { inspector } = useAmiga().amiga;
    const { ports } = $derived(inspector);
    onMount(() => inspector.watch('ports'));

    const potgoBits = [['OUTRY', 0x8000], ['DATRY', 0x4000], ['OUTRX', 0x2000], ['DATRX', 0x1000], ['OUTLY', 0x800], ['DATLY', 0x400], ['OUTLX', 0x200], ['DATLX', 0x100]] as const;
</script>

<SiPanel name="ports">
    <div class="grid max-w-140 min-w-95 grid-cols-2 gap-x-4 gap-y-5">
        {#each ports.control as { joydat, potdat, m0v, m1v, m0h, m1h }, i}
            <SiSection title="Control Port {i + 1}" class="gap-1.5!">
                <SiValue name="JOYDAT" value={joydat} digits={4} />
                <SiValue name="POTDAT" value={potdat} digits={4} />
                <div class="mt-1 grid grid-cols-2 gap-y-0.5"><SiLight name="M0V" on={m0v} /><SiLight name="M0H" on={m0h} /><SiLight name="M1V" on={m1v} /><SiLight name="M1H" on={m1h} /></div>
            </SiSection>
        {/each}
        <SiSection title="POTGO" class="gap-1.5!">
            <SiValue name="Value" value={ports.potgo} digits={4} />
            <div class="mt-1 grid grid-cols-2 gap-y-0.5">{#each potgoBits as [name, mask]}<SiLight {name} on={!!(ports.potgo & mask)} />{/each}</div>
        </SiSection>
        <SiSection title="POTGOR" class="gap-1.5!">
            <SiValue name="Value" value={ports.potgor} digits={4} />
            <div class="mt-1 flex flex-col gap-0.5">{#each potgoBits as [name, mask], i}{#if i % 2}<SiLight {name} on={!!(ports.potgor & mask)} />{/if}{/each}</div>
        </SiSection>
    </div>
</SiPanel>
