<!-- See SiAmAgnusPanel.qml. The lights show which DMA channels are enabled. -->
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
    <div class="flex items-center justify-between gap-1"><SiLight {name} {on} small /><SiValue {name} {value} digits={6} small hidesName /></div>
{/snippet}

<SiPanel name="agnus">
    <div class="flex max-w-140 min-w-95 flex-col gap-1.5">
        <div class="grid grid-cols-4 gap-x-3">
            <SiSection title="Bitplanes" class="gap-px!">
                {#each agnus.bitplanes as value, i}{@render pointer(String(i + 1), isEnabled(0x100) && i < agnus.bitplaneCount, value)}{/each}
                {#each agnus.bitplaneModulos as value, i}<SiValue name="Mod {i + 1}" {value} digits={4} small />{/each}
            </SiSection>
            <SiSection title="Sprites" class="gap-px!">
                {#each agnus.sprites as value, i}{@render pointer(String(i), isEnabled(0x20), value)}{/each}
            </SiSection>
            <SiSection title="Blitter" class="gap-px!">
                {#each agnus.blitter as value, i}{@render pointer(sources[i], isEnabled(0x40) && !!(agnus.bltcon0 & 0x800 >> i), value)}{/each}
                {#each agnus.blitterModulos as value, i}<SiValue name="Mod {sources[i]}" {value} digits={4} small />{/each}
                <div class="flex justify-between leading-4.25"><SiLight name="BLTPRI" on={!!(agnus.dmacon & 0x400)} small /><SiLight name="BLS" on={agnus.slowdown} small /></div>
            </SiSection>
            <SiSection title="Audio" class="gap-px!">
                {#each agnus.audio as value, i}{@render pointer(String(i), isEnabled(1 << i), value)}{/each}
                {#each agnus.audioLatches as value, i}<SiValue name="LC {i}" {value} digits={6} small />{/each}
            </SiSection>
        </div>
        <div class="grid grid-cols-3 gap-x-3">
            <SiSection title="Control" class="col-span-2 gap-px!">
                <div class="grid grid-cols-2 gap-x-3 gap-y-px">
                    <SiValue name="DMACON" value={agnus.dmacon} digits={4} small /><SiValue name="DDFSTRT" value={agnus.ddfstrt} digits={4} small />
                    <SiValue name="BPLCON0" value={agnus.bplcon0} digits={4} small /><SiValue name="DDFSTOP" value={agnus.ddfstop} digits={4} small />
                    <SiValue name="FMODE" value={agnus.fmode} digits={4} small /><SiValue name="DIWSTRT" value={agnus.diwstrt} digits={4} small />
                    <SiValue name="DIWHIGH" value={agnus.diwhigh} digits={4} small /><SiValue name="DIWSTOP" value={agnus.diwstop} digits={4} small />
                </div>
            </SiSection>
            <SiSection title="Copper, Disk, Beam" class="gap-px!">
                {@render pointer('COPPC', isEnabled(0x80), agnus.copper)}
                {@render pointer('DSKPT', isEnabled(0x10), agnus.disk)}
                <SiValue name="VPOS" value={agnus.vpos} digits={4} small /><SiValue name="HPOS" value={agnus.hpos} digits={4} small />
            </SiSection>
        </div>
    </div>
</SiPanel>
