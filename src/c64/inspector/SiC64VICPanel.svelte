<!-- See SiC64VICPanel.qml -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SiLight from '../../emulator/inspector/SiLight.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiSection from '../../emulator/inspector/SiSection.svelte';
    import SiValue from '../../emulator/inspector/SiValue.svelte';
    import { useC64 } from '../context';

    const { inspector } = useC64().c64;
    const { vic } = $derived(inspector);
    const { sprite } = $derived(vic);
    onMount(() => inspector.watch('vic'));

    // The sources of interrupts and their bits
    const sources = [['Raster', 1], ['Spr./Bg', 2], ['Spr./Spr.', 4], ['Lightpen', 8]] as const;
</script>

{#snippet lights(items: (readonly [string, boolean])[])}
    <div class="grid grid-cols-2 gap-x-2 leading-3.75">{#each items as [name, on]}<SiLight {name} {on} small />{/each}</div>
{/snippet}

{#snippet colors(names: string[], values: string[])}
    <div class="flex gap-1">
        {#each values as color, i}<span role="img" aria-label={names[i]} title={names[i]} class="h-4 flex-1 rounded-[3px] border border-black/40" style:background-color={color}></span>{/each}
    </div>
{/snippet}

<SiPanel name="vic">
    <div class="grid max-w-140 min-w-95 grid-cols-3 gap-x-3">
        <div class="flex min-w-0 flex-col gap-2">
            <SiSection title="Counters">
                <SiValue name="X counter" value={vic.x} digits={3} /><SiValue name="Y counter" value={vic.y} digits={3} />
                <SiValue name="VC" value={vic.vc} digits={3} /><SiValue name="VC base" value={vic.vcBase} digits={3} />
                <SiValue name="RC" value={vic.rc} digits={1} /><SiValue name="VMLI" value={vic.vmli} />
            </SiSection>
            <SiSection title="Lightpen">
                <SiValue name="X latch" value={vic.lightpenX} /><SiValue name="Y latch" value={vic.lightpenY} />
                {@render lights([['Line', vic.lightpenLine], ['IRQ', vic.lightpenTriggered]])}
            </SiSection>
        </div>
        <div class="flex min-w-0 flex-col gap-2">
            <SiSection title="Display">
                <div class="flex items-center gap-1"><span class="mr-auto">Control:</span><SiValue name="Control 1" value={vic.control1} hidesName /><SiValue name="Control 2" value={vic.control2} hidesName /></div>
                <div class="flex items-center gap-1"><span class="mr-auto">Scroll:</span><SiValue name="Scroll X" value={vic.scrollX} digits={1} hidesName /><SiValue name="Scroll Y" value={vic.scrollY} digits={1} hidesName /></div>
                <output aria-label="Mode" class="text-small truncate leading-3.75">{vic.mode}</output>
                <output aria-label="Size" class="text-small leading-3.75">{vic.size}</output>
                {@render lights([['DEN', vic.den], ['Bad line', vic.badLine], ['Display', vic.displayState], ['VBlank', vic.vblank], ['HFlop', vic.hFlop], ['VFlop', vic.vFlop]])}
                {@render colors(['Border', 'Background 0', 'Background 1', 'Background 2', 'Background 3'], vic.colors)}
            </SiSection>
            <SiSection title="Memory">
                <SiValue name="Select" value={vic.memorySelect} />
                <SiValue name="Bank" value={vic.bank} digits={4} /><SiValue name="Screen" value={vic.screen} digits={4} /><SiValue name="Chars" value={vic.characters} digits={4} />
                <div class="leading-3.75"><SiLight name="Ultimax" on={vic.ultimax} small /></div>
            </SiSection>
        </div>
        <div class="flex min-w-0 flex-col gap-2">
            <SiSection title="Interrupts">
                <SiValue name="Rasterline" value={vic.rasterline} digits={3} />
                <div class="text-small grid grid-cols-[1fr_auto_auto] items-center gap-x-1.5 leading-3.75">
                    <span title="Enabled and requested interrupts">En./Req.:</span><SiValue name="Enabled" value={vic.mask} hidesName /><SiValue name="Requested" value={vic.requests} hidesName />
                    {#each sources as [name, bit]}
                        <span class="whitespace-nowrap">{name}</span>
                        {#each [vic.mask, vic.requests] as value, i}
                            <span role="img" aria-label="{name} {i ? 'requested' : 'enabled'}: {value & bit ? 'on' : 'off'}"
                                  class="size-2.5 justify-self-center rounded-[3px] border {value & bit ? 'bg-accent border-accent' : 'bg-inset border-inset-border'}"></span>
                        {/each}
                    {/each}
                </div>
            </SiSection>
            <SiSection title="Sprite {inspector.selectedSprite}">
                <div role="tablist" aria-label="Sprites" class="su-bezel su-fill divide-widget-border flex divide-x overflow-hidden">
                    {#each Array(8).keys() as nr}
                        <button role="tab" aria-selected={nr === inspector.selectedSprite} onclick={() => inspector.select({ selectedSprite: nr })}
                                class="text-tiny h-4 flex-1 {nr === inspector.selectedSprite ? 'su-fill-accent text-accent-text' : 'active:su-fill-down'}">{nr}</button>
                    {/each}
                </div>
                <div class="flex justify-between"><SiValue name="X" value={sprite.x} digits={3} /><SiValue name="Y" value={sprite.y} /></div>
                {@render lights([['Enabled', sprite.enabled], ['Multicol', sprite.multicolor], ['Exp. X', sprite.expandX], ['Exp. Y', sprite.expandY],
                    ['Behind', sprite.priority], ['Hit spr.', sprite.hitsSprite], ['Hit bg', sprite.hitsBackground]])}
                {@render colors(['Sprite color', 'Extra color 1', 'Extra color 2'], sprite.colors)}
            </SiSection>
        </div>
    </div>
</SiPanel>
