<!-- See SiAmCIAPanel.qml -->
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

<SiPanel name="cia">
    {#snippet controls()}
        <span class="text-small mr-auto whitespace-nowrap" title={cia.idleCycles ? `Idle for ${cia.idleCycles} cycles` : 'Active'}>Active time: {cia.activity} %</span>
        <SuSegmentedControl items={['CIA A', 'CIA B']} current={selectedCia} onselect={(nr) => inspector.select({ selectedCia: nr })} />
    {/snippet}
    <div class="grid max-w-140 min-w-95 grid-cols-2 gap-x-3 gap-y-2">
        {#each cia.ports as { port, register, direction }, i}
            <SiSection title="Data Port {'AB'[i]}">
                <div class="flex justify-between gap-2">
                    <div class="flex flex-col gap-0.75">
                        <SiValue name="Register" value={register} /><SiValue name="Register" value={register} binary hidesName />
                        <SiValue name="Direction" value={direction} /><SiValue name="Direction" value={direction} binary hidesName />
                    </div>
                    <div class="flex w-18 flex-col leading-3.5">
                        {#each [7, 6, 5, 4, 3, 2, 1, 0] as bit}<SiLight name={pins[selectedCia][i][bit]} on={!!(port >> bit & 1)} small />{/each}
                    </div>
                </div>
            </SiSection>
        {/each}
        {#each cia.timers as { count, latch, running, toggle, output, oneShot }, i}
            <SiSection title="Timer {'AB'[i]}">
                <div class="flex justify-between gap-2">
                    <div class="flex flex-col gap-0.75"><SiValue name="Count" value={count} digits={4} /><SiValue name="Latch" value={latch} digits={4} /></div>
                    <div class="flex w-18 flex-col leading-3.5">
                        <SiLight name="Running" on={running} small /><SiLight name="Toggle" on={toggle} small /><SiLight name="PB out" on={output} small /><SiLight name="One shot" on={oneShot} small />
                    </div>
                </div>
            </SiSection>
        {/each}
        <SiSection title="Interrupts">
            <div class="flex justify-between"><SiValue name="Mask" value={cia.mask} /><SiValue name="Mask" value={cia.mask} binary hidesName /></div>
            <div class="flex justify-between"><SiValue name="Control" value={cia.control} /><SiValue name="Control" value={cia.control} binary hidesName /></div>
            <div class="flex justify-between"><SiLight name="{selectedCia ? 'INT6' : 'INT2'} line grounded" on={cia.interrupts} small /><SiLight name="Alarm IRQ" on={cia.alarmEnabled} small /></div>
        </SiSection>
        <div class="flex justify-between gap-2">
            <SiSection title="Time of Day">
                <SiValue name="Count" value={cia.time} digits={6} /><SiValue name="Latch" value={cia.latch} digits={6} /><SiValue name="Alarm" value={cia.alarm} digits={6} />
            </SiSection>
            <SiSection title="Serial"><SiValue name="Shift" value={cia.shift} /><SiValue name="Data" value={cia.data} /></SiSection>
        </div>
    </div>
</SiPanel>
