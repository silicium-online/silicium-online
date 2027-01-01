<!-- See SiAmPortPanel.qml. Like the Agnus panel, this one is made for the full height of a column.
     The text of the serial port fills the rest. -->
<script lang="ts">
    import { onMount, tick } from 'svelte';
    import SuSegmentedControl from '../../sulfur/SuSegmentedControl.svelte';
    import SiLight from '../../emulator/inspector/SiLight.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiSection from '../../emulator/inspector/SiSection.svelte';
    import SiValue from '../../emulator/inspector/SiValue.svelte';
    import { useAmiga } from '../context';

    const { inspector } = useAmiga().amiga;
    const { ports } = $derived(inspector);
    onMount(() => inspector.watch('ports'));

    let direction = $state(0);              // 0 = outgoing, 1 = incoming
    let log: HTMLElement;
    const text = $derived(inspector.serial[direction]);

    // The latest characters come last
    $effect(() => {
        void text;
        void tick().then(() => { if (log) log.scrollTop = log.scrollHeight; });
    });

    const potgoBits = [['OUTRY', 0x8000], ['DATRY', 0x4000], ['OUTRX', 0x2000], ['DATRX', 0x1000], ['OUTLY', 0x800], ['DATLY', 0x400], ['OUTLX', 0x200], ['DATLX', 0x100]] as const;
    const lines = ['TXD', 'RXD', 'RTS', 'CTS', 'DSR', 'CD', 'DTR'];
</script>

<SiPanel name="ports">
    <div class="flex h-full max-w-140 min-h-133 min-w-95 flex-col gap-5">
        <div class="grid grid-cols-2 gap-x-4 gap-y-5">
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
        <SiSection title="Serial Port" class="min-h-0 flex-1 gap-1.5!">
            <div class="grid grid-cols-2 gap-x-4 gap-y-1.5">
                <SiValue name="SERPER" value={ports.serper} digits={4} /><output aria-label="Baud rate" class="text-right">{ports.baudRate} Baud</output>
                <SiValue name="Receive shift" value={ports.receive[0]} digits={4} /><SiValue name="Transmit shift" value={ports.transmit[0]} digits={4} />
                <SiValue name="Receive buffer" value={ports.receive[1]} digits={4} /><SiValue name="Transmit buffer" value={ports.transmit[1]} digits={4} />
            </div>
            <div class="mt-1 grid grid-cols-4 gap-y-0.5"><SiLight name="LONG" on={!!(ports.serper & 0x8000)} />{#each lines as name, i}<SiLight {name} on={ports.lines[i]} />{/each}</div>
            <div bind:this={log} role="log" aria-label={direction ? 'Incoming' : 'Outgoing'} class="bg-inset border-inset-border mt-1.5 min-h-0 flex-1 overflow-y-auto rounded-su border px-1 font-mono text-[12px] leading-4 break-all whitespace-pre-wrap select-text">{text}</div>
        </SiSection>
    </div>
    {#snippet controls()}<SuSegmentedControl items={['Outgoing', 'Incoming']} current={direction} onselect={(index) => { direction = index; }} />{/snippet}
</SiPanel>
