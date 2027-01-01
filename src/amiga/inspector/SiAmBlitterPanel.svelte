<!-- See SiAmBlitterPanel.qml. Like the Agnus panel, this one is made for the full height of a column. -->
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

    const flags = $derived([
        ['Exclusive fill', blitter.bltcon1 & 0x10], ['Inclusive fill', blitter.bltcon1 & 8], ['Fill carry', blitter.bltcon1 & 4],
        ['Descending', blitter.bltcon1 & 2], ['Line mode', blitter.bltcon1 & 1], ['BBUSY', blitter.busy],
        ['First word', blitter.firstWord], ['Last word', blitter.lastWord], ['BZERO', blitter.zero]] as const);
    const channels = $derived([
        { name: 'A', values: [blitter.a.hold, blitter.a.old, blitter.a.new] }, { name: 'B', values: [blitter.b.hold, blitter.b.old, blitter.b.new] },
        { name: 'C', values: [blitter.c] }, { name: 'D', values: [blitter.d] }]);

    // The output combines all minterms that are switched on. Lower case letters stand for inverted inputs.
    const inputs = $derived([blitter.a.hold, blitter.b.hold, blitter.c]);
    const minterms = $derived(['abc', 'abC', 'aBc', 'aBC', 'Abc', 'AbC', 'ABc', 'ABC'].map((name, nr) => ({
        name, on: !!(blitter.bltcon0 >> nr & 1), value: inputs.reduce((result, value, i) => result & (nr >> 2 - i & 1 ? value : ~value), 0xFFFF)
    })));
    const output = $derived(minterms.reduce((result, { on, value }) => on ? result | value : result, 0));
</script>

<SiPanel name="blitter">
    <div class="flex max-w-140 min-w-95 flex-col gap-4">
        <SiSection title="Control" class="gap-1.5!">
            <div class="grid grid-cols-3 gap-x-4 gap-y-0.5">
                <SiValue name="BLTCON0" value={blitter.bltcon0} digits={4} /><SiValue name="BLTCON1" value={blitter.bltcon1} digits={4} /><span class="mb-1"></span>
                {#each flags as [name, on]}<SiLight {name} on={!!on} />{/each}
            </div>
        </SiSection>
        <SiSection title="Data" class="gap-1.5!">
            <div class="grid grid-cols-4 gap-x-2.5">
                {#each channels as { name, values }, i}
                    <div class="flex flex-col gap-1.5">
                        <SiLight name="Channel {name}" on={!!(blitter.bltcon0 & 0x800 >> i)} />
                        {#each values as value, k}<SiValue name={['Hold', 'Old', 'New'][k]} {value} digits={4} />{/each}
                    </div>
                {/each}
            </div>
        </SiSection>
        <div class="grid grid-cols-2 gap-x-4">
            <div class="flex min-w-0 flex-col gap-4">
                <SiSection title="Mask" class="gap-1.5!">
                    <SiValue name="Unmasked" value={blitter.a.new} digits={4} binary />
                    <SiValue name="First word" value={blitter.firstMask} digits={4} binary />
                    <SiValue name="Last word" value={blitter.lastMask} digits={4} binary />
                    <SiValue name="Masked" value={blitter.a.old} digits={4} binary />
                </SiSection>
                {#each [{ name: 'A', shift: blitter.shiftA, ...blitter.barrelA }, { name: 'B', shift: blitter.shiftB, ...blitter.barrelB }] as { name, shift, input, output }}
                    <SiSection title="Barrel Shifter {name}" class="gap-1.5!">
                        <SiValue name="Input" value={input} digits={4} binary /><SiValue name="Shift" value={shift} digits={2} /><SiValue name="Output" value={output} digits={4} binary />
                    </SiSection>
                {/each}
            </div>
            <div class="flex min-w-0 flex-col gap-4">
                <!-- The inputs A and B are the outputs of the barrel shifters -->
                <SiSection title="Minterms" class="gap-1.5!">
                    <SiValue name="Input C" value={blitter.c} digits={4} binary />
                    {#each minterms as { name, on, value }}
                        <div class="flex items-center justify-between"><SiLight {name} {on} /><SiValue name="{name} value" {value} digits={4} binary hidesName /></div>
                    {/each}
                </SiSection>
                <!-- The input is the output of the minterms. It is computed here, because the core only considers four of them (fillIn). -->
                <SiSection title="Fill" class="gap-1.5!">
                    <SiValue name="Input" value={output} digits={4} binary /><SiValue name="Output" value={blitter.fill.output} digits={4} binary />
                </SiSection>
            </div>
        </div>
    </div>
</SiPanel>
