<!-- See SiC64CIAPanel.qml. Unlike most panels, this one is made for a layout in which it uses the full height of a
     column. In a smaller area, it scrolls. -->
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
        <output aria-label={name} class="bg-inset border-inset-border h-4.75 rounded-su border px-1 font-mono text-[12px] leading-4.25">{clock(value)}</output>
    </span>
{/snippet}

{#snippet value(name: string, value: number)}
    <div class="flex justify-between"><div class="w-26"><SiValue {name} {value} /></div><SiValue {name} {value} binary hidesName /></div>
{/snippet}

<SiPanel name="cia">
    {#snippet controls()}
        <span class="text-small mr-auto whitespace-nowrap" title={cia.idleCycles ? `Idle for ${cia.idleCycles} cycles` : 'Active'}>Active time: {cia.activity} %</span>
        <SuSegmentedControl items={['CIA 1', 'CIA 2']} current={selectedCia} onselect={(nr) => inspector.select({ selectedCia: nr })} />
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
            <div class="mt-1"><SiLight name="{selectedCia ? 'NMI' : 'IRQ'} line grounded" on={cia.interrupts} /></div>
        </SiSection>
        <div class="flex min-w-0 flex-col gap-5">
            <SiSection title="Time of Day" class="gap-1.5!">
                {@render time('Time', cia.time)}
                {@render time('Alarm', cia.alarm)}
                <div class="mt-1 grid grid-cols-2"><SiLight name="Alarm IRQ" on={cia.alarmEnabled} /><SiLight name="PM" on={!!(cia.time[0] & 0x80)} /></div>
            </SiSection>
            <SiSection title="Serial" class="gap-1.5!">
                <SiValue name="Shift" value={cia.shift} />
                <SiValue name="Data" value={cia.data} />
            </SiSection>
        </div>
    </div>
</SiPanel>
