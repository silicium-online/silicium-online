<!-- The registers of the CPU (see SiAmCPUPanel.qml) -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiSection from '../../emulator/inspector/SiSection.svelte';
    import SiValue from '../../emulator/inspector/SiValue.svelte';
    import { useAmiga } from '../context';

    const { amiga } = useAmiga();
    const { inspector } = amiga;
    const { cpu } = $derived(inspector);
    onMount(() => inspector.watch('registers'));

    // Some registers and flags only exist in newer processors (see CPURev)
    const is68010 = $derived(amiga.config['CPU.REVISION'] >= 1);
    const is68020 = $derived(amiga.config['CPU.REVISION'] >= 2);

    const flags = $derived(([
        [is68020 ? 'T1' : 'T', 15, true], ['T0', 14, is68020], ['S', 13, true], ['M', 12, is68020], ['I2', 10, true], ['I1', 9, true], ['I0', 8, true],
        ['X', 4, true], ['N', 3, true], ['Z', 2, true], ['V', 1, true], ['C', 0, true]] as const).map(([name, bit, enabled]) => ({ name, on: !!(cpu.sr >> bit & 1), enabled })));
</script>

{#snippet flag(name: string, on: boolean, enabled = true)}
    <span class="text-tiny flex min-w-3.5 flex-col items-center gap-0.5 leading-none {enabled ? '' : 'text-disabled'}" role="img" aria-label="{name}: {on ? 'on' : 'off'}">
        <span class="size-3 rounded-[3px] border {on ? 'bg-accent border-accent' : 'bg-inset border-inset-border'}"></span>{name}
    </span>
{/snippet}

<SiPanel name="registers">
    <div class="flex max-w-140 min-w-95 flex-col gap-2">
        <div class="grid grid-cols-3 gap-x-4">
            <SiSection title="Data">{#each cpu.d as value, i}<SiValue name="D{i}" {value} digits={8} />{/each}</SiSection>
            <SiSection title="Address">{#each cpu.a as value, i}<SiValue name="A{i}" {value} digits={8} />{/each}</SiSection>
            <SiSection title="Control">
                <SiValue name="PC" value={cpu.pc0} digits={8} />
                <SiValue name="USP" value={cpu.usp} digits={8} />
                <SiValue name="ISP" value={cpu.isp} digits={8} />
                <SiValue name="MSP" value={cpu.msp} digits={8} enabled={is68020} />
                <SiValue name="VBR" value={cpu.vbr} digits={8} enabled={is68010} />
                <SiValue name="CACR" value={cpu.cacr} enabled={is68020} />
                <SiValue name="CAAR" value={cpu.caar} enabled={is68020} />
            </SiSection>
        </div>
        <SiSection title="Status">
            <div class="flex justify-between py-0.5">
                {#each flags as { name, on, enabled }}{@render flag(name, on, enabled)}{/each}{@render flag('HLT', cpu.halted)}
            </div>
            <div class="flex justify-between">
                <SiValue name="IRD" value={cpu.ird} digits={4} small />
                <SiValue name="IRC" value={cpu.irc} digits={4} small />
                <SiValue name="IPL" value={cpu.ipl} digits={1} small />
                <SiValue name="FC" value={cpu.fc} digits={1} small />
                <SiValue name="SFC" value={cpu.sfc} digits={1} small enabled={is68010} />
                <SiValue name="DFC" value={cpu.dfc} digits={1} small enabled={is68010} />
            </div>
        </SiSection>
    </div>
</SiPanel>
