<!-- The minterm generator of the Blitter (see SiAmBlitterPanel.qml). The output combines all minterms that are switched on. -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SiLight from '../../emulator/inspector/SiLight.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiSection from '../../emulator/inspector/SiSection.svelte';
    import SiValue from '../../emulator/inspector/SiValue.svelte';
    import { useAmiga } from '../context';

    const { inspector } = useAmiga().amiga;
    const { blitter } = $derived(inspector);
    onMount(() => inspector.watch('minterms'));

    const inputs = $derived([blitter.a.hold, blitter.b.hold, blitter.c]);

    // Lower case letters stand for inverted inputs
    const minterms = $derived(['abc', 'abC', 'aBc', 'aBC', 'Abc', 'AbC', 'ABc', 'ABC'].map((name, nr) => ({
        name, on: !!(blitter.bltcon0 >> nr & 1), value: inputs.reduce((result, value, i) => result & (nr >> 2 - i & 1 ? value : ~value), 0xFFFF)
    })));
</script>

<SiPanel name="minterms">
    <div class="grid max-w-140 min-w-95 grid-cols-2 gap-x-3">
        <div class="flex min-w-0 flex-col gap-2">
            <SiSection title="Inputs">
                {#each inputs as value, i}<SiValue name={'ABC'[i]} {value} digits={4} binary small />{/each}
            </SiSection>
            <SiSection title="Function">
                <SiValue name="BLTCON0" value={blitter.bltcon0} digits={4} small /><SiValue name="Minterms" value={blitter.bltcon0 & 0xFF} binary small />
            </SiSection>
            <SiSection title="Output">
                <SiValue name="D" value={blitter.d} digits={4} binary small />
            </SiSection>
        </div>
        <SiSection title="Minterms">
            {#each minterms as { name, on, value }}
                <div class="flex items-center justify-between"><SiLight {name} {on} small /><SiValue name="{name} value" {value} digits={4} binary small hidesName /></div>
            {/each}
        </SiSection>
    </div>
</SiPanel>
