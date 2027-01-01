<!-- See SiAmLogicAnalyzerPanel.qml -->
<script lang="ts">
    import { onMount } from 'svelte';
    import { formatNumber } from '../../emulator/inspector/numbers';
    import type { Phase } from '../../emulator/inspector/logic-view';
    import SiLogicPanel from '../../emulator/inspector/SiLogicPanel.svelte';
    import { useAmiga } from '../context';
    import { sampleCount, type Sample } from '../inspector.svelte';

    const { amiga } = useAmiga();
    const { inspector } = amiga;
    const { logic } = $derived(inspector);
    onMount(() => inspector.watch('logic'));

    // The signals, which are numbered as in Probe
    const memory = 1, ipl = 2;
    const signals: { text: string, probe: number, address?: number }[] = [
        { text: 'None', probe: 0 }, { text: 'Memory', probe: memory }, { text: 'IPL', probe: ipl },
        ...([
            ['DMACONR', 0x002], ['VPOSR', 0x004], ['VHPOSR', 0x006], ['DSKDATR', 0x008], ['JOY0DAT', 0x00A], ['JOY1DAT', 0x00C], ['CLXDAT', 0x00E],
            ['ADKCONR', 0x010], ['POT0DAT', 0x012], ['POT1DAT', 0x014], ['POTGOR', 0x016], ['SERDATR', 0x018], ['DSKBYTR', 0x01A],
            ['INTENAR', 0x01C], ['INTREQR', 0x01E], ['DENISEID', 0x07C]
        ] as const).map(([text, offset]) => ({ text, probe: memory, address: 0xDFF000 + offset }))
    ];

    // The users of the bus, ordered as in BusOwner. The last item is the channel of the XRay view that provides the color.
    const owners: [string, string, number][] = [
        ['', '', -1], ['CPU', 'CPU', 6], ['REF', 'Refresh', 7], ['DSK', 'Disk DMA', 2],
        ...Array.from({ length: 4 }, (_, nr): [string, string, number] => [`AUD${nr}`, `Audio DMA ${nr}`, 3]),
        ...Array.from({ length: 8 }, (_, nr): [string, string, number] => [`BPL${nr + 1}`, `Bitplane DMA ${nr + 1}`, 5]),
        ...Array.from({ length: 8 }, (_, nr): [string, string, number] => [`SPR${nr}`, `Sprite DMA ${nr}`, 4]),
        ['COP', 'Copper', 0], ['BLT', 'Blitter', 1], ['BLK', 'Blocked', -1]
    ];
    const blocked = owners.length - 1;

    function phaseOf({ frame, line, cycle, owner, address, data, values, symbol }: Sample): Phase {
        const [access, accessText, channel] = owners[owner] ?? owners[0];
        return {
            cycle, access, accessText, color: owner === blocked ? '#ff0000' : inspector.xray.colors[channel], symbol,
            position: [formatNumber(frame, 0), formatNumber(line, 3), formatNumber(cycle, 3)].join(':'),
            values: [access ? address : -1, access ? data : -1, ...values]
        };
    }
    const phases = $derived([...Array<undefined>(sampleCount - logic.samples.length).fill(undefined), ...logic.samples.map(phaseOf)]);

    const latest = $derived.by(() => {
        const sample = logic.samples.at(-1);
        return sample && ((sample.frame * 1000) + sample.line) * 1000 + sample.cycle;
    });
</script>

<SiLogicPanel {phases} phasesPerCycle={1} {latest} cycleText="DMA Cycle" {signals} {memory} columnWidth={54}
              bits={[24, 16, ...logic.probes.map((probe) => probe === 0 ? 0 : probe === memory ? 16 : 3)]} digits={amiga.addressDigits}
              probes={logic.probes} addresses={logic.addresses} paused={amiga.paused} showsSymbols={inspector.showsSymbols}
              onsymbols={(value) => inspector.showSymbols(value)} onconnect={(channel, probe, address) => inspector.connect(channel, probe, address)} />
