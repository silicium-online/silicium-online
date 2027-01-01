<!-- See SiAmPaulaPanel.qml. If there is more space, the diagrams become larger. -->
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

    // The bits of DSKLEN, DSKBYTR, and ADKCON
    const diskFlags = $derived([
        ['DMAEN', paula.dsklen & 0x8000], ['PRECOMP1', paula.adkcon & 0x4000], ['WRITE', paula.dsklen & 0x4000], ['PRECOMP0', paula.adkcon & 0x2000],
        ['BYTEREADY', paula.dskbytr & 0x8000], ['MFMPREC', paula.adkcon & 0x1000], ['DMAON', paula.dskbytr & 0x4000], ['UARTBRK', paula.adkcon & 0x800],
        ['DISKWRITE', paula.dskbytr & 0x2000], ['WORDSYNC', paula.adkcon & 0x400], ['WORDEQUAL', paula.dskbytr & 0x1000], ['MSBSYNC', paula.adkcon & 0x200],
        ['', 0], ['FAST', paula.adkcon & 0x100]] as const);

    // The states of the state machine and the transitions between them
    const states = [{ state: 0, x: 64, y: 248 }, { state: 1, x: 192, y: 248 }, { state: 5, x: 320, y: 248 }, { state: 2, x: 448, y: 248 }, { state: 3, x: 320, y: 424 }];
    const transitions = ['M68 214C84 20 428 20 446 206', 'M84 222Q124 176 166 218', 'M212 222Q252 176 294 218', 'M340 222Q380 176 422 218', 'M172 274Q132 318 94 282', 'M308 278C270 346 130 342 84 288',
        'M446 282Q432 364 360 410', 'M308 390Q324 318 408 256', 'M288 432C160 456 84 380 68 290'];
</script>

<SiPanel name="paula">
    <div class="flex h-full min-h-72 min-w-95 gap-2">
        <SiSection title="Interrupts" class="w-22 shrink-0">
            <div class="text-small grid grid-cols-[1fr_auto_auto] items-center gap-x-1 leading-3.75">
                <span>Bit</span><span class="text-tiny" title="Enabled interrupts (INTENA)">Ena</span><span class="text-tiny" title="Requested interrupts (INTREQ)">Req</span>
                {#each sources as name, i}
                    <span>{name}</span>
                    {#each [paula.enabled, paula.requested] as value, k}
                        {const on = $derived(!!(value & 0x4000 >> i))}
                        <span role="img" aria-label="{name} {k ? 'requested' : 'enabled'}: {on ? 'on' : 'off'}" class="size-2.5 justify-self-center rounded-[3px] border {on ? 'bg-accent border-accent' : 'bg-inset border-inset-border'}"></span>
                    {/each}
                {/each}
            </div>
            <SiValue name="INTENA" value={paula.enabled} digits={4} small /><SiValue name="INTREQ" value={paula.requested} digits={4} small />
        </SiSection>
        <div class="flex w-38.5 shrink-0 flex-col gap-2">
            <SiSection title="Disk Controller">
                <div class="text-small flex justify-between leading-3.75">Drive:{#each [0, 1, 2, 3] as nr}<SiLight name={String(nr)} on={paula.drive === nr} small />{/each}</div>
                <div class="text-small flex justify-between leading-3.75">State:<output aria-label="State">{diskStates[paula.diskState]}</output></div>
                <SiValue name="DSKLEN" value={paula.dsklen} digits={4} small /><SiValue name="DSKBYTR" value={paula.dskbytr} digits={4} small />
                <span title={paula.dsksync === 0x4489 ? undefined : 'Most disks use 4489'} class={paula.dsksync === 0x4489 ? '' : 'text-status-error'}><SiValue name="DSKSYNC" value={paula.dsksync} digits={4} small /></span>
                <SiValue name="ADKCON" value={paula.adkcon} digits={4} small />
                <div class="grid grid-cols-[1fr_auto] gap-x-1 leading-3.5 [&>span]:text-tiny">{#each diskFlags as [name, bit]}{#if name}<SiLight {name} on={!!bit} small />{:else}<span></span>{/if}{/each}</div>
            </SiSection>
            <SiSection title="FIFO Buffer">
                <div class="flex justify-between">
                    {#each paula.fifo as value, i}<span class={i < paula.fifoCount ? '' : 'invisible'}><SiValue name="Byte {i}" {value} small hidesName /></span>{/each}
                </div>
            </SiSection>
        </div>
        <SiSection title="Audio" class="flex-1">
            <div class="text-small grid grid-cols-[auto_repeat(4,auto)] items-center justify-between gap-y-0.75">
                <span></span>{#each ['LEN', 'PER', 'VOL', 'DAT'] as name}<span class="text-center leading-3.5">{name}</span>{/each}
                {#each paula.channels as { registers }, nr}
                    <span>{nr}</span>
                    {#each registers as value, i}<SiValue name="AUD{nr}{['LEN', 'PER', 'VOL', 'DAT'][i]}" {value} digits={i === 2 ? 2 : 4} small hidesName />{/each}
                {/each}
            </div>
            <div class="grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-1">
                {#each paula.channels as { state }, nr}
                    {const text = $derived(`Channel ${nr}: State ${state.toString(2).padStart(3, '0')}`)}
                    <figure class="flex min-h-0 min-w-0 flex-col" title={text}>
                        <svg role="img" aria-label={text} viewBox="16 40 480 428" class="min-h-0 w-full flex-1 fill-none stroke-current" stroke-width="10">
                            <defs><marker id="arrow-{nr}" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto" class="stroke-none"><path d="M0 0L10 5L0 10z" fill="currentColor" /></marker></defs>
                            {#each transitions as d}<path {d} marker-end="url(#arrow-{nr})" />{/each}
                            {#each states as { state: value, x, y }}<circle cx={x} cy={y} r="32" class={value === state ? 'fill-accent stroke-accent' : 'fill-inset'} />{/each}
                        </svg>
                        <figcaption class="text-tiny text-center leading-2.5">{nr}</figcaption>
                    </figure>
                {/each}
            </div>
        </SiSection>
    </div>
</SiPanel>
