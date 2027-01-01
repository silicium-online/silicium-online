<!-- See SiAmDeniseColPanel.qml. If there is more space, the swatches become larger. -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiSection from '../../emulator/inspector/SiSection.svelte';
    import SiValue from '../../emulator/inspector/SiValue.svelte';
    import { toCss } from '../inspector.svelte';
    import { useAmiga } from '../context';

    const { inspector } = useAmiga().amiga;
    const { denise } = $derived(inspector);
    onMount(() => inspector.watch('colors'));

    const bank = $derived(denise.bplcon[3] >> 13);          // The one the color registers belong to

    // For example, "Color 5: #FF8800 (255, 136, 0)"
    const describe = (nr: number, color: string) => `Color ${nr}: ${color.toUpperCase()} (${[1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)).join(', ')})`;
</script>

<SiPanel name="colors">
    <div class="flex h-full min-h-72 min-w-95 flex-col gap-2">
        <div class="grid min-h-0 flex-1 grid-cols-2 gap-x-3 gap-y-1.5">
            {#each [0, 1, 2, 3] as nr}
                <SiSection title="Bank {nr}{nr === bank ? ' (selected)' : ''}">
                    <div class="grid flex-1 grid-cols-8 grid-rows-4 gap-0.5">
                        {#each denise.colors.slice(32 * nr, 32 * nr + 32) as value, i}
                            {const text = $derived(describe(32 * nr + i, toCss(value)))}
                            <span role="img" aria-label={text} title={text} class="rounded-[3px] border border-black/40" style:background-color={toCss(value)}></span>
                        {/each}
                    </div>
                </SiSection>
            {/each}
        </div>
        <SiSection title="Readable Color Registers">
            <div class="grid grid-cols-8 justify-items-center gap-y-0.5">
                {#each denise.registers as value, i}<span title="COLOR{String(i).padStart(2, '0')}"><SiValue name="COLOR{String(i).padStart(2, '0')}" {value} digits={4} small hidesName /></span>{/each}
            </div>
        </SiSection>
    </div>
</SiPanel>
