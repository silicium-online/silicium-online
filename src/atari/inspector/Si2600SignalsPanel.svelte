<!-- The strobe registers of the TIA and everything the program can read (see Si2600TIARegPanel.qml and Si2600TIAIntPanel.qml).
     Like the PIA panel, this one is made for the full height of a column. -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SiLight from '../../emulator/inspector/SiLight.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiSection from '../../emulator/inspector/SiSection.svelte';
    import SiValue from '../../emulator/inspector/SiValue.svelte';
    import { useAtari } from '../context';
    import Si2600Register from './Si2600Register.svelte';
    import { collisions, inputs, registers, type Register } from './registers';

    const { inspector } = useAtari().atari;
    const values = $derived(inspector.tia.registers);
    onMount(() => inspector.watch('tia'));

    const strobes: Register[] = ['WSYNC', 'RSYNC', 'RESP0', 'RESP1', 'RESM0', 'RESM1', 'RESBL', 'HMOVE', 'HMCLR', 'CXCLR'];

    // The objects that collide, starting with bit 7 and bit 6 of the first register
    const pairs = ['M0-P1', 'M0-P0', 'M1-P0', 'M1-P1', 'P0-PF', 'P0-BL', 'P1-PF', 'P1-BL', 'M0-PF', 'M0-BL', 'M1-PF', 'M1-BL', 'BL-PF', '', 'P0-P1', 'M0-M1'];
    const rows = ['P0', 'P1', 'M0', 'M1', 'BL'], columns = ['P1', 'M0', 'M1', 'BL', 'PF'];

    function collision(first: string, second: string) {
        const nr = pairs.findIndex((pair) => pair === `${first}-${second}` || pair === `${second}-${first}`);
        return !!(values[collisions + (nr >> 1)] >> (nr & 1 ? 6 : 7) & 1);
    }

    // All collisions in a single number
    const cx = $derived(Array.from({ length: 8 }, (_, i) => values[collisions + i] >> 6 << 2 * i).reduce((a, b) => a | b));
    const isSet = $derived((name: Register) => !!(values[registers.indexOf(name)] & 2));
</script>

<SiPanel name="signals">
    <div class="grid max-w-140 min-w-95 grid-cols-[1fr_1.4fr] gap-x-4">
        <SiSection title="Strobes" class="gap-1.5!">{#each strobes as name}<Si2600Register {name} kind="strobe" />{/each}</SiSection>
        <div class="flex min-w-0 flex-col gap-5">
            <SiSection title="Collisions" class="gap-1.5!">
                <div class="grid grid-cols-6 items-center justify-items-center leading-6">
                    <span></span>{#each columns as name}<span>{name}</span>{/each}
                    {#each rows as first, row}
                        <span>{first}</span>
                        {#each columns as second, column}
                            {const on = $derived(column >= row && collision(first, second))}
                            {#if column < row}<span></span>
                            {:else}<span role="img" aria-label="{first} - {second}: {on ? 'on' : 'off'}" title="{first} - {second}"
                                         class="size-3 rounded-[3px] border {on ? 'bg-accent border-accent' : 'bg-inset border-inset-border'}"></span>{/if}
                        {/each}
                    {/each}
                </div>
                <SiValue name="All collisions" value={cx} digits={4} />
            </SiSection>
            <SiSection title="Inputs" class="gap-1.5!">
                <div class="grid grid-cols-2 gap-y-0.5">{#each Array(6).keys() as i}<SiLight name="INPT{i}" on={!!(values[inputs + i] & 0x80)} />{/each}</div>
            </SiSection>
            <SiSection title="Beam" class="gap-1.5!">
                <div class="grid grid-cols-2"><SiLight name="VSYNC" on={isSet('VSYNC')} /><SiLight name="VBLANK" on={isSet('VBLANK')} /></div>
            </SiSection>
        </div>
    </div>
</SiPanel>
