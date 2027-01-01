<!-- See Si2600LogicAnalyzerPanel.qml. A CPU cycle is drawn as three columns, one for each color clock cycle. -->
<script lang="ts">
    import { onMount } from 'svelte';
    import { formatNumber } from '../../emulator/inspector/numbers';
    import type { Phase } from '../../emulator/inspector/logic-view';
    import SiLogicPanel from '../../emulator/inspector/SiLogicPanel.svelte';
    import { useAtari } from '../context';
    import type { Sample } from '../inspector.svelte';
    import { registers } from './registers';

    const { atari } = useAtari();
    const { inspector } = atari;
    const { logic, xray } = $derived(inspector);
    onMount(() => inspector.watch('logic'));

    // The signals. Except for the memory, they are numbered as in Probe.
    const memory = 1, motionCounter = 7;
    const signals: { text: string, probe: number, address?: number }[] = [
        ...['None', 'Memory', 'PHI1', 'PHI2', 'RDY', 'SEC', 'SEC latch', 'HMC', 'HBLANK', 'VBLANK', 'VSYNC', 'Playfield', 'Ball', 'Missile 0', 'Missile 1', 'Player 0', 'Player 1']
            .map((text, probe) => ({ text, probe })),
        ...([
            ['CXM0P', 0x00], ['CXM1P', 0x01], ['CXP0FB', 0x02], ['CXP1FB', 0x03], ['CXM0FB', 0x04], ['CXM1FB', 0x05], ['CXBLPF', 0x06], ['CXPPMM', 0x07],
            ['INPT0', 0x08], ['INPT1', 0x09], ['INPT2', 0x0A], ['INPT3', 0x0B], ['INPT4', 0x0C], ['INPT5', 0x0D],
            ['SWCHA', 0x280], ['SWCHB', 0x282], ['INTIM', 0x284], ['INSTAT', 0x285]
        ] as const).map(([text, address]) => ({ text, probe: memory, address }))
    ];
    const sizeOf = (probe: number) => probe === 0 ? 0 : probe === memory ? 8 : probe === motionCounter ? 4 : 1;

    // The XRay channel of the cycles in which the CPU waits
    const waits = 6;

    // Names the access to the bus with a short name and with a long one. Accesses to the TIA have the colors of the XRay view.
    // The previous sample tells if the CPU has to wait. Writes are always carried out.
    function accessOf({ reads, register, channel }: Sample, previous?: Sample): [string, string, string?] {
        if (register >= 0) return [registers[register] ?? 'WRITE', 'CPU write', xray.colors[channel]];
        if (previous && !previous.isReady) return ['WAIT', 'CPU wait', xray.colors[waits]];
        return reads ? ['READ', 'CPU read'] : ['WRITE', 'CPU write'];
    }

    // The trace may start and end inside of a CPU cycle
    const columnCount = 3 * 171;
    const phases = $derived.by(() => {
        const result: (Phase | undefined)[] = [];
        const { samples } = logic;
        for (let i = 0, next; i < samples.length; i = next) {
            for (next = i + 1; next < samples.length && samples[next].clock === samples[i].clock;) next++;
            const [access, accessText, color] = accessOf(samples[i], samples[i - 1]);
            const columns = samples.slice(i, next).map(({ frame, line, cycle, address, data, values, symbol }, k): Phase => ({
                cycle, access: k ? undefined : access, accessText, color, symbol,
                position: [formatNumber(frame, 0), formatNumber(line, 3), formatNumber(cycle, 3)].join(':'), values: [address, data, ...values]
            }));
            const missing = Array<undefined>(3 - columns.length).fill(undefined);
            result.push(...i ? [] : missing, ...columns, ...i ? missing : []);
        }
        return [...Array<undefined>(Math.max(0, columnCount - result.length)).fill(undefined), ...result];
    });
    const latest = $derived(logic.samples.at(-1));
</script>

<SiLogicPanel {phases} phasesPerCycle={3} latest={latest && 3 * latest.clock + latest.cycle % 3} cycleText="Color Clock" columnWidth={18} {signals} {memory}
              bits={[13, 8, ...logic.probes.map(sizeOf)]} probes={logic.probes} addresses={logic.addresses} paused={atari.paused} showsSymbols={inspector.showsSymbols}
              onsymbols={(value) => inspector.showSymbols(value)} onconnect={(channel, probe, address) => inspector.connect(channel, probe, address)} />
