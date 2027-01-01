<!-- See SiAmAgnusPanel.qml. The lights show which DMA channels are enabled. Unlike most panels, this one is made for a layout
     in which it uses the full height of a column. In a smaller area, it scrolls. -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SiLight from '../../emulator/inspector/SiLight.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiSection from '../../emulator/inspector/SiSection.svelte';
    import SiValue from '../../emulator/inspector/SiValue.svelte';
    import { useAmiga } from '../context';

    const { inspector } = useAmiga().amiga;
    const { agnus } = $derived(inspector);
    onMount(() => inspector.watch('agnus'));

    // All channels depend on the master switch (DMAEN)
    const isEnabled = $derived((mask: number) => !!(agnus.dmacon & 0x200) && !!(agnus.dmacon & mask));
    const sources = ['A', 'B', 'C', 'D'];
</script>

{#snippet pointer(name: string, on: boolean, value: number)}
    <div class="flex items-center justify-between gap-1"><SiLight {name} {on} /><SiValue {name} {value} digits={6} hidesName /></div>
{/snippet}

<SiPanel name="agnus">
    <div class="grid max-w-140 min-w-95 grid-cols-3 gap-x-4 gap-y-5">
        <SiSection title="Bitplanes" class="gap-1.5!">
            {#each agnus.bitplanes as value, i}{@render pointer(`BPL${i + 1}`, isEnabled(0x100) && i < agnus.bitplaneCount, value)}{/each}
            <div class="mt-2 flex flex-col gap-1.5">
                {#each agnus.bitplaneModulos as value, i}<SiValue name="BPL{i + 1}MOD" {value} digits={4} />{/each}
            </div>
        </SiSection>
        <SiSection title="Sprites" class="gap-1.5!">
            {#each agnus.sprites as value, i}{@render pointer(`SPR${i}`, isEnabled(0x20), value)}{/each}
        </SiSection>
        <SiSection title="Audio" class="gap-1.5!">
            {#each agnus.audio as value, i}{@render pointer(`AUD${i}`, isEnabled(1 << i), value)}{/each}
            <div class="mt-2 flex flex-col gap-1.5">
                {#each agnus.audioLatches as value, i}<SiValue name="AUD{i}LC" {value} digits={6} />{/each}
            </div>
        </SiSection>
        <SiSection title="Blitter" class="gap-1.5!">
            {#each agnus.blitter as value, i}{@render pointer(`BLT${sources[i]}`, isEnabled(0x40) && !!(agnus.bltcon0 & 0x800 >> i), value)}{/each}
            <div class="mt-2 flex flex-col gap-1.5">
                {#each agnus.blitterModulos as value, i}<SiValue name="BLT{sources[i]}MOD" {value} digits={4} />{/each}
            </div>
            <div class="mt-2 flex justify-between"><SiLight name="BLTPRI" on={!!(agnus.dmacon & 0x400)} /><SiLight name="BLS" on={agnus.slowdown} /></div>
        </SiSection>
        <SiSection title="Control" class="gap-1.5!">
            <SiValue name="DMACON" value={agnus.dmacon} digits={4} />
            <SiValue name="BPLCON0" value={agnus.bplcon0} digits={4} />
            <SiValue name="FMODE" value={agnus.fmode} digits={4} />
            <div class="mt-2 flex flex-col gap-1.5">
                <SiValue name="DDFSTRT" value={agnus.ddfstrt} digits={4} />
                <SiValue name="DDFSTOP" value={agnus.ddfstop} digits={4} />
                <SiValue name="DIWSTRT" value={agnus.diwstrt} digits={4} />
                <SiValue name="DIWSTOP" value={agnus.diwstop} digits={4} />
                <SiValue name="DIWHIGH" value={agnus.diwhigh} digits={4} />
            </div>
        </SiSection>
        <div class="flex min-w-0 flex-col gap-5">
            <SiSection title="Copper and Disk" class="gap-1.5!">
                {@render pointer('COP', isEnabled(0x80), agnus.copper)}
                {@render pointer('DSK', isEnabled(0x10), agnus.disk)}
            </SiSection>
            <SiSection title="Beam" class="gap-1.5!">
                <SiValue name="VPOS" value={agnus.vpos} digits={4} />
                <SiValue name="HPOS" value={agnus.hpos} digits={4} />
            </SiSection>
        </div>
    </div>
</SiPanel>
