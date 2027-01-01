<!-- The registers of the CPU (see SiC64CPUPanel.qml) -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SiLight from '../../emulator/inspector/SiLight.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiSection from '../../emulator/inspector/SiSection.svelte';
    import SiValue from '../../emulator/inspector/SiValue.svelte';
    import { useC64 } from '../context';

    const { c64 } = useC64();
    const { inspector } = c64;
    const { cpu } = $derived(inspector);
    onMount(() => inspector.watch('registers'));

    const registers = $derived([['A', cpu.a], ['X', cpu.x], ['Y', cpu.y], ['SP', cpu.sp]] as const);
    const flags = $derived(([
        ['N', 'Negative', 0x80], ['V', 'Overflow', 0x40], ['B', 'Break', 0x10], ['D', 'Decimal', 0x08], ['I', 'IRQs off', 0x04], ['Z', 'Zero', 0x02], ['C', 'Carry', 0x01]
    ] as const).map(([name, text, mask]) => ({ name: `${name} (${text})`, on: !!(cpu.flags & mask) })));

    // The sources of interrupts (see INTSRC_CIA and the others in CPUTypes.h)
    const lines = $derived([
        { name: 'IRQ', on: cpu.irq !== 0, sources: [['CIA 1', cpu.irq & 1], ['VICII', cpu.irq & 2], ['EPort', cpu.irq & 16]] as const },
        { name: 'NMI', on: cpu.nmi !== 0, sources: [['CIA 2', cpu.nmi & 1], ['Keyboard', cpu.nmi & 32], ['EPort', cpu.nmi & 16]] as const }
    ]);
</script>

{#snippet values(list: readonly (readonly [name: string, value: number])[])}
    {#each list as [name, value]}
        <div class="flex justify-between"><div class="w-26"><SiValue {name} {value} /></div><SiValue {name} {value} binary hidesName /></div>
    {/each}
{/snippet}

<SiPanel name="registers">
    <div class="grid max-w-140 min-w-90 grid-cols-2 gap-x-4">
        <div class="flex min-w-0 flex-col gap-3">
            <SiSection title="Registers">
                <div class="flex items-center justify-between">
                    <div class="w-26"><SiValue name="PC" value={cpu.pc} digits={4} /></div>
                    <span class="text-tiny text-status-error leading-none">{cpu.isBusy && c64.paused ? 'Not in fetch phase' : ''}</span>
                </div>
                {@render values(registers)}
            </SiSection>
            <SiSection title="Processor Port">{@render values([['Port', cpu.port], ['Direction', cpu.direction]])}</SiSection>
        </div>
        <div class="flex min-w-0 flex-col gap-3">
            <SiSection title="Status Flags">
                {#each flags as { name, on }}<SiLight {name} {on} />{/each}
            </SiSection>
            <SiSection title="Lines">
                <div class="grid grid-cols-2 gap-x-3 gap-y-1">
                    {#each lines as { name, on, sources }}
                        <div class="flex flex-col gap-0.5">
                            <SiLight {name} {on} />
                            <div class="flex flex-col gap-0.5 pl-4">{#each sources as [source, mask]}<SiLight name={source} on={mask !== 0} small />{/each}</div>
                        </div>
                    {/each}
                    <SiLight name="RDY" on={cpu.rdy} /><SiLight name="JAM" on={cpu.jammed} />
                </div>
            </SiSection>
        </div>
    </div>
</SiPanel>
