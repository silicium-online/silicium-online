<!-- See Si2600PIAPanel.qml -->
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
    <div class="grid max-w-140 min-w-95 grid-cols-2 gap-x-3 gap-y-2">
        {#each pia.ports as { register, direction, external, port }, i}
            <SiSection title="Data Port {'AB'[i]}">
                <div class="flex justify-between gap-2">
                    <div class="flex flex-col gap-0.75">
                        {#each [['Register', register], ['Direction', direction], ['External', external]] as const as [name, value]}
                            <SiValue {name} {value} /><span class="flex justify-end"><SiValue {name} {value} binary hidesName /></span>
                        {/each}
                    </div>
                    <div class="flex w-20 flex-col leading-4">
                        {#each [7, 6, 5, 4, 3, 2, 1, 0] as bit}<SiLight name={pins[i][bit]} on={!!(port >> bit & 1)} small />{/each}
                    </div>
                </div>
            </SiSection>
        {/each}
        <SiSection title="Timer">
            <div class="flex justify-between gap-2">
                <div class="flex flex-col gap-0.75"><SiValue name="INTIM" value={pia.timer} /><SiValue name="Counter" value={pia.counter} digits={3} /></div>
                <div class="flex w-20 flex-col leading-4">{#each timers as [interval, name]}<SiLight {name} on={pia.interval === interval} small />{/each}</div>
            </div>
        </SiSection>
        <SiSection title="Interrupts">
            <div class="text-small grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-3 gap-y-1">
                <span></span><span></span><span>Timer</span><span>PA7</span>
                {#each [['Enabled', pia.enabled], ['Pending', pia.pending]] as const as [name, value]}
                    <span>{name}:</span><SiValue {name} {value} hidesName />
                    {#each [['Timer', 0x80], ['PA7', 0x40]] as const as [source, mask]}
                        <span role="img" aria-label="{source} {name}: {value & mask ? 'on' : 'off'}"
                              class="size-2.5 justify-self-center rounded-[3px] border {value & mask ? 'bg-accent border-accent' : 'bg-inset border-inset-border'}"></span>
                    {/each}
                {/each}
            </div>
        </SiSection>
    </div>
</SiPanel>
