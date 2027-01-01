<!-- See SiAmBlitterPanel.qml. The minterm generator has a panel of its own. -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SiLight from '../../emulator/inspector/SiLight.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiSection from '../../emulator/inspector/SiSection.svelte';
    import SiValue from '../../emulator/inspector/SiValue.svelte';
    import { useAmiga } from '../context';

    const { inspector } = useAmiga().amiga;
    const { blitter } = $derived(inspector);
    onMount(() => inspector.watch('blitter'));

    const flags = [['Exclusive fill', 0x10], ['Inclusive fill', 8], ['Fill carry', 4], ['Descending', 2], ['Line mode', 1]] as const;
    const channels = $derived([
        { name: 'A', values: [blitter.a.hold, blitter.a.old, blitter.a.new] }, { name: 'B', values: [blitter.b.hold, blitter.b.old, blitter.b.new] },
        { name: 'C', values: [blitter.c] }, { name: 'D', values: [blitter.d] }]);
</script>

<SiPanel name="blitter">
    <div class="grid max-w-140 min-w-95 grid-cols-2 gap-x-3">
        <div class="flex min-w-0 flex-col gap-2">
            <SiSection title="Control">
                <SiValue name="BLTCON0" value={blitter.bltcon0} digits={4} small /><SiValue name="BLTCON1" value={blitter.bltcon1} digits={4} small />
                <div class="grid grid-cols-2 gap-x-1 leading-3.75">
                    {#each flags as [name, mask]}<SiLight {name} on={!!(blitter.bltcon1 & mask)} small />{/each}
                    <SiLight name="BBUSY" on={blitter.busy} small />
                </div>
            </SiSection>
            <SiSection title="Data">
                <div class="text-small grid grid-cols-[1fr_repeat(3,auto)] items-center gap-x-1 gap-y-0.75">
                    <span></span>{#each ['Hold', 'Old', 'New'] as name}<span class="text-center leading-3.5">{name}</span>{/each}
                    {#each channels as { name, values }, i}
                        <SiLight name="Channel {name}" on={!!(blitter.bltcon0 & 0x800 >> i)} small />
                        {#each values as value, k}<SiValue name="{name} {['hold', 'old', 'new'][k]}" {value} digits={4} small hidesName />{/each}
                        {#if i === 2}<span class="col-span-2"></span>{/if}
                    {/each}
                    <span class="col-span-2 justify-self-end"><SiLight name="BZERO" on={blitter.zero} small /></span>
                </div>
            </SiSection>
            <SiSection title="Fill">
                <SiValue name="Input" value={blitter.fill.input} digits={4} binary small /><SiValue name="Output" value={blitter.fill.output} digits={4} binary small />
            </SiSection>
        </div>
        <div class="flex min-w-0 flex-col gap-2">
            <SiSection title="Mask">
                <SiValue name="Unmasked" value={blitter.a.new} digits={4} binary small />
                <SiValue name="First word" value={blitter.firstMask} digits={4} binary small /><SiValue name="Last word" value={blitter.lastMask} digits={4} binary small />
                <SiValue name="Masked" value={blitter.a.old} digits={4} binary small />
                <div class="flex justify-between leading-3.75"><SiLight name="First word" on={blitter.firstWord} small /><SiLight name="Last word" on={blitter.lastWord} small /></div>
            </SiSection>
            {#each [{ name: 'A', shift: blitter.shiftA, ...blitter.barrelA }, { name: 'B', shift: blitter.shiftB, ...blitter.barrelB }] as { name, shift, input, output }}
                <SiSection title="Barrel Shifter {name}">
                    <SiValue name="Input" value={input} digits={4} binary small /><SiValue name="Shift" value={shift} digits={2} small /><SiValue name="Output" value={output} digits={4} binary small />
                </SiSection>
            {/each}
        </div>
    </div>
</SiPanel>
