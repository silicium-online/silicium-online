<!-- See SiC64CIAPanel.qml -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SuSegmentedControl from '../../sulfur/SuSegmentedControl.svelte';
    import SiLight from '../../emulator/inspector/SiLight.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiSection from '../../emulator/inspector/SiSection.svelte';
    import SiValue from '../../emulator/inspector/SiValue.svelte';
    import { useC64 } from '../context';

    const { inspector } = useC64().c64;
    const { cia, selectedCia } = $derived(inspector);
    onMount(() => inspector.watch('cia'));

    // What the pins are connected to, starting with bit 0
    const pins = [
        [['C0, JB0', 'C1, JB1', 'C2, JB2', 'C3, JB3', 'C4, BTNB', 'C5', 'C6', 'C7'], ['R0, JA0', 'R1, JA1', 'R2, JA2', 'R3, JA3', 'R4, BTNA', 'R5', 'R6', 'R7']],
        [['VA14', 'VA15', 'User M', 'ATN out', 'CLK out', 'DATA out', 'CLK in', 'DATA in'], ['User C', 'User D', 'User E', 'User F', 'User H', 'User J', 'User K', 'User L']]
    ];

    // The clock counts in BCD format
    const clock = ([hours, minutes, seconds, tenths]: number[]) => [hours & 0x7F, minutes, seconds].map((value) => value.toString(16).padStart(2, '0')).join(':') + '.' + tenths.toString(16);
</script>

{#snippet time(name: string, value: number[])}
    <span class="flex items-center justify-between gap-1">
        {name}:
        <output aria-label={name} class="bg-inset border-inset-border h-4.75 rounded-su border px-0.5 font-mono text-[11px] leading-4.25">{clock(value)}</output>
    </span>
{/snippet}

<SiPanel name="cia">
    {#snippet controls()}
        <span class="text-small mr-auto whitespace-nowrap" title={cia.idleCycles ? `Idle for ${cia.idleCycles} cycles` : 'Active'}>Active time: {cia.activity} %</span>
        <SuSegmentedControl items={['CIA 1', 'CIA 2']} current={selectedCia} onselect={(nr) => inspector.select({ selectedCia: nr })} />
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
            <SiLight name="{selectedCia ? 'NMI' : 'IRQ'} line grounded" on={cia.interrupts} small />
        </SiSection>
        <div class="flex justify-between gap-2">
            <SiSection title="Time of Day">
                {@render time('Time', cia.time)}{@render time('Alarm', cia.alarm)}
                <div class="flex justify-between"><SiLight name="Alarm IRQ" on={cia.alarmEnabled} small /><SiLight name="PM" on={!!(cia.time[0] & 0x80)} small /></div>
            </SiSection>
            <SiSection title="Serial"><SiValue name="Shift" value={cia.shift} /><SiValue name="Data" value={cia.data} /></SiSection>
        </div>
    </div>
</SiPanel>
