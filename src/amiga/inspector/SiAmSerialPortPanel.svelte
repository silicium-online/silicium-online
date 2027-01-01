<!-- The lower part of SiAmPortPanel.qml. The text that is sent or received fills the rest. -->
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
    onMount(() => inspector.watch('serial'));

    let direction = $state(0);              // 0 = outgoing, 1 = incoming
    let log: HTMLElement;
    const text = $derived(inspector.serial[direction]);

    // The latest characters come last
    $effect(() => {
        void text;
        void tick().then(() => { if (log) log.scrollTop = log.scrollHeight; });
    });

    const lines = ['TXD', 'RXD', 'RTS', 'CTS', 'DSR', 'CD', 'DTR'];
</script>

<SiPanel name="serial">
    {#snippet controls()}<SuSegmentedControl items={['Outgoing', 'Incoming']} current={direction} onselect={(index) => { direction = index; }} />{/snippet}
    <div class="flex h-full min-h-68 min-w-95 flex-col gap-4">
        <SiSection title="Registers" class="max-w-140 gap-1.5!">
            <div class="grid grid-cols-2 gap-x-4 gap-y-1.5">
                <SiValue name="SERPER" value={ports.serper} digits={4} /><output aria-label="Baud rate" class="text-right">{ports.baudRate} Baud</output>
                <SiValue name="Receive shift" value={ports.receive[0]} digits={4} /><SiValue name="Transmit shift" value={ports.transmit[0]} digits={4} />
                <SiValue name="Receive buffer" value={ports.receive[1]} digits={4} /><SiValue name="Transmit buffer" value={ports.transmit[1]} digits={4} />
            </div>
        </SiSection>
        <SiSection title="Signals" class="max-w-140 gap-1.5!">
            <div class="grid grid-cols-4 gap-y-0.5"><SiLight name="LONG" on={!!(ports.serper & 0x8000)} />{#each lines as name, i}<SiLight {name} on={ports.lines[i]} />{/each}</div>
        </SiSection>
        <div bind:this={log} role="log" aria-label={direction ? 'Incoming' : 'Outgoing'} class="bg-inset border-inset-border min-h-0 flex-1 overflow-y-auto rounded-su border px-1 font-mono text-[12px] leading-4 break-all whitespace-pre-wrap select-text">{text}</div>
    </div>
</SiPanel>
