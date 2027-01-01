<!-- See SiAmPaulaPanel.qml. Like the Agnus panel, this one is made for the full height of a column. -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SiLight from '../../emulator/inspector/SiLight.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiSection from '../../emulator/inspector/SiSection.svelte';
    import SiValue from '../../emulator/inspector/SiValue.svelte';
    import { useAmiga } from '../context';

    const { inspector } = useAmiga().amiga;
    const { paula } = $derived(inspector);
    onMount(() => inspector.watch('paula'));

    // The sources of interrupts, starting with bit 14
    const sources = ['INTEN', 'EXTER', 'DSKSYN', 'RBF', 'AUD3', 'AUD2', 'AUD1', 'AUD0', 'BLIT', 'VERTB', 'COPER', 'PORTS', 'SOFT', 'DSKBLK', 'TBE'];

    // See DriveDmaState
    const diskStates = ['Idle', 'Waiting for sync', 'Reading', 'Writing', 'Flushing'];

    const audioRegisters = ['LEN', 'PER', 'VOL', 'DAT'];

    // The states of the state machine and the transitions between them
    const states = [{ state: 0, x: 64, y: 248 }, { state: 1, x: 192, y: 248 }, { state: 5, x: 320, y: 248 }, { state: 2, x: 448, y: 248 }, { state: 3, x: 320, y: 424 }];
    const transitions = ['M68 214C84 20 428 20 446 206', 'M84 222Q124 176 166 218', 'M212 222Q252 176 294 218', 'M340 222Q380 176 422 218', 'M172 274Q132 318 94 282', 'M308 278C270 346 130 342 84 288',
        'M446 282Q432 364 360 410', 'M308 390Q324 318 408 256', 'M288 432C160 456 84 380 68 290'];
</script>

{#snippet lights(register: number, items: (readonly [string, number])[])}
    <div class="mb-1 flex flex-col gap-0.5">{#each items as [name, mask]}<SiLight {name} on={!!(register & mask)} />{/each}</div>
{/snippet}

<SiPanel name="paula">
    <div class="flex max-w-140 min-w-95 flex-col gap-5">
        <div class="grid grid-cols-3 gap-x-4">
            <SiSection title="Interrupts" class="gap-1.5!">
                <div class="grid grid-cols-[1fr_auto_auto] items-center gap-x-2 leading-5">
                    <span>Bit</span><span class="text-small" title="Enabled interrupts (INTENA)">Ena</span><span class="text-small" title="Requested interrupts (INTREQ)">Req</span>
                    {#each sources as name, i}
                        <span>{name}</span>
                        {#each [paula.enabled, paula.requested] as value, k}
                            {const on = $derived(!!(value & 0x4000 >> i))}
                            <span role="img" aria-label="{name} {k ? 'requested' : 'enabled'}: {on ? 'on' : 'off'}" class="size-3 justify-self-center rounded-[3px] border {on ? 'bg-accent border-accent' : 'bg-inset border-inset-border'}"></span>
                        {/each}
                    {/each}
                </div>
                <SiValue name="INTENA" value={paula.enabled} digits={4} />
                <SiValue name="INTREQ" value={paula.requested} digits={4} />
            </SiSection>
            <div class="col-span-2 flex min-w-0 flex-col gap-5">
                <SiSection title="Disk Controller" class="gap-1.5!">
                    <div class="flex justify-between">Drive:{#each [0, 1, 2, 3] as nr}<SiLight name={`Df${nr}`} on={paula.drive === nr} />{/each}</div>
                    <div class="flex justify-between">State:<output aria-label="State">{diskStates[paula.diskState]}</output></div>
                    <div class="mt-1 grid grid-cols-2 gap-x-4">
                        <div class="flex flex-col gap-1.5">
                            <SiValue name="DSKLEN" value={paula.dsklen} digits={4} />
                            {@render lights(paula.dsklen, [['DMAEN', 0x8000], ['WRITE', 0x4000]])}
                            <SiValue name="DSKBYTR" value={paula.dskbytr} digits={4} />
                            {@render lights(paula.dskbytr, [['BYTEREADY', 0x8000], ['DMAON', 0x4000], ['DISKWRITE', 0x2000], ['WORDEQUAL', 0x1000]])}
                        </div>
                        <div class="flex flex-col gap-1.5">
                            <SiValue name="ADKCON" value={paula.adkcon} digits={4} />
                            {@render lights(paula.adkcon, [['PRECOMP1', 0x4000], ['PRECOMP0', 0x2000], ['MFMPREC', 0x1000], ['UARTBRK', 0x800], ['WORDSYNC', 0x400], ['MSBSYNC', 0x200], ['FAST', 0x100]])}
                            <span title={paula.dsksync === 0x4489 ? undefined : 'Most disks use 4489'} class={paula.dsksync === 0x4489 ? '' : 'text-status-error'}><SiValue name="DSKSYNC" value={paula.dsksync} digits={4} /></span>
                        </div>
                    </div>
                </SiSection>
                <SiSection title="FIFO Buffer" class="gap-1.5!">
                    <div class="flex gap-2">
                        {#each paula.fifo as value, i}<span class={i < paula.fifoCount ? '' : 'invisible'}><SiValue name="Byte {i}" {value} hidesName /></span>{/each}
                    </div>
                </SiSection>
            </div>
        </div>
        <div class="grid grid-cols-4 gap-x-2.5">
            {#each paula.channels as { registers, state }, nr}
                {const text = $derived(`Channel ${nr}: State ${state.toString(2).padStart(3, '0')}`)}
                <SiSection title="Audio {nr}" class="gap-1.5!">
                    {#each registers as value, i}<SiValue name={audioRegisters[i]} {value} digits={i === 2 ? 2 : 4} />{/each}
                    <figure title={text}>
                        <svg role="img" aria-label={text} viewBox="16 40 480 428" class="w-full fill-none stroke-current" stroke-width="10">
                            <defs><marker id="arrow-{nr}" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto" class="stroke-none"><path d="M0 0L10 5L0 10z" fill="currentColor" /></marker></defs>
                            {#each transitions as d}<path {d} marker-end="url(#arrow-{nr})" />{/each}
                            {#each states as { state: value, x, y }}<circle cx={x} cy={y} r="32" class={value === state ? 'fill-accent stroke-accent' : 'fill-inset'} />{/each}
                        </svg>
                    </figure>
                </SiSection>
            {/each}
        </div>
    </div>
</SiPanel>
