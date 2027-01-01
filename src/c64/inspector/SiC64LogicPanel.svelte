<!-- See SiC64LogicAnalyzerPanel.qml. A CPU cycle is drawn as two columns, one for each clock phase. In the first phase, the VICII
     accesses the bus. In the second one, the bus belongs to the CPU, unless the VICII has taken it away. -->
<script lang="ts">
    import { onMount } from 'svelte';
    import { formatNumber } from '../../emulator/inspector/numbers';
    import type { Phase } from '../../emulator/inspector/logic-view';
    import SiLogicPanel from '../../emulator/inspector/SiLogicPanel.svelte';
    import { useC64 } from '../context';
    import { sampleCount, type Sample } from '../inspector.svelte';

    const { c64 } = useC64();
    const { inspector } = c64;
    const { logic } = $derived(inspector);
    onMount(() => inspector.watch('logic'));

    // The signals. Except for the memory, they are numbered as in Probe.
    const memory = 1;
    const signals: { text: string, probe: number, address?: number }[] = [
        { text: 'None', probe: 0 }, { text: 'Memory', probe: memory },
        { text: 'IRQ', probe: 2 }, { text: 'NMI', probe: 3 }, { text: 'RDY', probe: 4 }, { text: 'BA', probe: 5 }, { text: 'AEC', probe: 6 },
        { text: 'Bad Line', probe: 7 }, { text: 'R/W', probe: 8 },
        ...([
            ['VIC Control 1', 0xD011], ['VIC Raster', 0xD012], ['VIC Control 2', 0xD016], ['VIC Memory Setup', 0xD018], ['VIC IRQ Flags', 0xD019],
            ['VIC IRQ Mask', 0xD01A], ['VIC Border Color', 0xD020], ['VIC Background', 0xD021], ['SID Oscillator 3', 0xD41B], ['SID Envelope 3', 0xD41C],
            ['CIA1 Port A', 0xDC00], ['CIA1 Port B', 0xDC01], ['CIA1 Timer A Lo', 0xDC04], ['CIA1 Timer A Hi', 0xDC05],
            ['CIA2 Port A', 0xDD00], ['CIA2 Port B', 0xDD01], ['Processor Port', 0x0001]
        ] as const).map(([text, address]) => ({ text, probe: memory, address }))
    ];

    const accessNames = ['REF', 'IDLE', 'C', 'G', 'P', 'S'];
    const accessTexts = ['VICII refresh', 'VICII idle', 'VICII c-access', 'VICII g-access', 'VICII p-access', 'VICII s-access'];
    const owners = { none: 0, cpu: 1, vicii: 2 };

    // Names the access to the bus with a short name and with a long one. The CPU stops while BA is low.
    function accessOf({ reads, isAvailable, phases }: Sample, nr: number): [string, string] {
        const { owner, access } = phases[nr];
        if (owner === owners.vicii) return [accessNames[access] ?? '', accessTexts[access] ?? ''];
        if (owner === owners.cpu) return reads ? ['READ', 'CPU read'] : ['WRITE', 'CPU write'];
        return nr === 0 || isAvailable ? ['', ''] : ['WAIT', 'CPU wait'];
    }

    // Accesses of the VICII appear in the colors of the XRay view
    function phasesOf(sample: Sample) {
        return sample.phases.map(({ owner, access, address, data, symbol }, nr): Phase => {
            const [short, long] = accessOf(sample, nr), isUsed = owner !== owners.none;
            return {
                cycle: sample.cycle, access: short, accessText: long, color: owner === owners.vicii ? inspector.xray.colors[access] : undefined, symbol,
                position: [formatNumber(sample.frame, 0), formatNumber(sample.line, 3), formatNumber(sample.cycle, 3), nr ? 'φ2' : 'φ1'].join(':'),
                values: [isUsed ? address : -1, isUsed ? data : -1, ...sample.values]
            };
        });
    }
    const phases = $derived([...Array<undefined>(2 * (sampleCount - logic.samples.length)).fill(undefined), ...logic.samples.flatMap(phasesOf)]);
</script>

<SiLogicPanel {phases} phasesPerCycle={2} latest={logic.samples.at(-1)?.clock} cycleText="Cycle" {signals} {memory}
              bits={[16, 8, ...logic.probes.map((probe) => probe === 0 ? 0 : probe === memory ? 8 : 1)]}
              probes={logic.probes} addresses={logic.addresses} paused={c64.paused} showsSymbols={inspector.showsSymbols}
              onsymbols={(value) => inspector.showSymbols(value)} onconnect={(channel, probe, address) => inspector.connect(channel, probe, address)} />
