<!-- See SiAmCIAPanel.qml. Like the Agnus panel, this one is made for the full height of a column. -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SuSegmentedControl from '../../sulfur/SuSegmentedControl.svelte';
    import SiLight from '../../emulator/inspector/SiLight.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiSection from '../../emulator/inspector/SiSection.svelte';
    import SiValue from '../../emulator/inspector/SiValue.svelte';
    import { useAmiga } from '../context';

    const { inspector } = useAmiga().amiga;
    const { cia, selectedCia } = $derived(inspector);
    onMount(() => inspector.watch('cia'));

    // What the pins are connected to, starting with bit 0
    const pins = [
        [['OVL', '/LED', '/CHNG', '/WPRO', '/TK0', '/RDY', '/FIR0', '/FIR1'], [0, 1, 2, 3, 4, 5, 6, 7].map((nr) => `Parallel ${nr}`)],
        [['BUSY', 'POUT', 'SEL/RI', '/DSR', '/CTS', '/CD', '/RTS', '/DTR'], ['/STEP', 'DIR', '/SIDE', '/SEL0', '/SEL1', '/SEL2', '/SEL3', '/MTR']]
    ];
</script>

{#snippet value(name: string, value: number)}
    <div class="flex justify-between"><div class="w-26"><SiValue {name} {value} /></div><SiValue {name} {value} binary hidesName /></div>
{/snippet}

<SiPanel name="cia">
    {#snippet controls()}
        <span class="text-small mr-auto whitespace-nowrap" title={cia.idleCycles ? `Idle for ${cia.idleCycles} cycles` : 'Active'}>Active time: {cia.activity} %</span>
        <SuSegmentedControl items={['CIA A', 'CIA B']} current={selectedCia} onselect={(nr) => inspector.select({ selectedCia: nr })} />
    {/snippet}
    <div class="grid max-w-140 min-w-95 grid-cols-2 gap-x-4 gap-y-5">
        {#each cia.ports as { port, register, direction }, i}
            <SiSection title="Data Port {'AB'[i]}" class="gap-1.5!">
                {@render value('Register', register)}
                {@render value('Direction', direction)}
                <div class="mt-1 flex flex-col gap-0.5">
                    {#each [7, 6, 5, 4, 3, 2, 1, 0] as bit}<SiLight name={pins[selectedCia][i][bit]} on={!!(port >> bit & 1)} />{/each}
                </div>
            </SiSection>
        {/each}
        {#each cia.timers as { count, latch, running, toggle, output, oneShot }, i}
            <SiSection title="Timer {'AB'[i]}" class="gap-1.5!">
                <SiValue name="Count" value={count} digits={4} />
                <SiValue name="Latch" value={latch} digits={4} />
                <div class="mt-1 grid grid-cols-2 gap-y-0.5">
                    <SiLight name="Running" on={running} /><SiLight name="Toggle" on={toggle} /><SiLight name="One shot" on={oneShot} /><SiLight name="PB out" on={output} />
                </div>
            </SiSection>
        {/each}
        <SiSection title="Interrupts" class="gap-1.5!">
            {@render value('Mask', cia.mask)}
            {@render value('Control', cia.control)}
            <div class="mt-1 flex flex-col gap-0.5"><SiLight name="{selectedCia ? 'INT6' : 'INT2'} line grounded" on={cia.interrupts} /><SiLight name="Alarm IRQ" on={cia.alarmEnabled} /></div>
        </SiSection>
        <div class="flex min-w-0 flex-col gap-5">
            <SiSection title="Time of Day" class="gap-1.5!">
                <SiValue name="Count" value={cia.time} digits={6} />
                <SiValue name="Latch" value={cia.latch} digits={6} />
                <SiValue name="Alarm" value={cia.alarm} digits={6} />
            </SiSection>
            <SiSection title="Serial" class="gap-1.5!">
                <SiValue name="Shift" value={cia.shift} />
                <SiValue name="Data" value={cia.data} />
            </SiSection>
        </div>
    </div>
</SiPanel>
