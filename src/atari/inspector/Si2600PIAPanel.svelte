<!-- See Si2600PIAPanel.qml. Unlike most panels, this one is made for a layout in which it uses the full height of a
     column. In a smaller area, it scrolls. -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SiLight from '../../emulator/inspector/SiLight.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiSection from '../../emulator/inspector/SiSection.svelte';
    import SiValue from '../../emulator/inspector/SiValue.svelte';
    import { useAtari } from '../context';

    const { inspector } = useAtari().atari;
    const { pia } = $derived(inspector);
    onMount(() => inspector.watch('pia'));

    // What the pins are connected to, starting with bit 0. The left player uses the upper half of port A.
    const pins = [
        ['P1 Up', 'P1 Down', 'P1 Left', 'P1 Right', 'P0 Up', 'P0 Down', 'P0 Left', 'P0 Right'],
        ['Reset', 'Select', 'Unused', 'Color', 'Unused', 'Unused', 'Difficulty P0', 'Difficulty P1']
    ];
    const timers = [[1, 'TIM1T'], [8, 'TIM8T'], [64, 'TIM64T'], [1024, 'T1024T']] as const;
</script>

<SiPanel name="pia">
    <div class="grid max-w-140 min-w-95 grid-cols-2 gap-x-4 gap-y-5">
        {#each pia.ports as { register, direction, external, port }, i}
            <SiSection title="Data Port {'AB'[i]}" class="gap-1.5!">
                {#each [['Register', register], ['Direction', direction], ['External', external]] as const as [name, value]}
                    <div class="flex justify-between"><div class="w-26"><SiValue {name} {value} /></div><SiValue {name} {value} binary hidesName /></div>
                {/each}
                <div class="mt-1 flex flex-col gap-0.5">
                    {#each [7, 6, 5, 4, 3, 2, 1, 0] as bit}<SiLight name={pins[i][bit]} on={!!(port >> bit & 1)} />{/each}
                </div>
            </SiSection>
        {/each}
        <SiSection title="Timer" class="gap-1.5!">
            <SiValue name="INTIM" value={pia.timer} />
            <SiValue name="Counter" value={pia.counter} digits={3} />
            <div class="mt-1 flex flex-col gap-0.5">{#each timers as [interval, name]}<SiLight {name} on={pia.interval === interval} />{/each}</div>
        </SiSection>
        <SiSection title="Interrupts" class="gap-1.5!">
            <SiValue name="Enabled" value={pia.enabled} />
            <SiValue name="Pending" value={pia.pending} />
            <div class="mt-1 grid grid-cols-[1fr_auto_auto] items-center gap-x-3 leading-5">
                <span>Source</span><span class="text-small">Enabled</span><span class="text-small">Pending</span>
                {#each [['Timer', 0x80], ['PA7', 0x40]] as const as [source, mask]}
                    <span>{source}</span>
                    {#each [['Enabled', pia.enabled], ['Pending', pia.pending]] as const as [name, value]}
                        <span role="img" aria-label="{source} {name}: {value & mask ? 'on' : 'off'}"
                              class="size-3 justify-self-center rounded-[3px] border {value & mask ? 'bg-accent border-accent' : 'bg-inset border-inset-border'}"></span>
                    {/each}
                {/each}
            </div>
        </SiSection>
    </div>
</SiPanel>
