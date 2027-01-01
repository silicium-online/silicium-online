<!-- See SiAmDeniseSprPanel.qml. If there is more space, the picture of the selected sprite becomes larger. -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SiLight from '../../emulator/inspector/SiLight.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiSection from '../../emulator/inspector/SiSection.svelte';
    import SiValue from '../../emulator/inspector/SiValue.svelte';
    import { toCss } from '../inspector.svelte';
    import { useAmiga } from '../context';

    const { inspector } = useAmiga().amiga;
    const { denise, spriteData } = $derived(inspector);
    const { sprite } = $derived(denise);
    onMount(() => inspector.watch('sprites'));

    let canvas: HTMLCanvasElement;
    let width = $state(0);

    // A sprite is 16 pixels wide. Color 0 is transparent.
    const cell = $derived(Math.max(1, Math.floor((width - 2) / 16)));
    const colors = $derived(sprite.colors.map(toCss).join());

    $effect(() => {
        const palette = colors.split(',');
        const context = canvas.getContext('2d')!;
        canvas.width = 16;
        canvas.height = Math.max(1, spriteData.length);
        for (const [y, line] of spriteData.entries()) {
            for (let x = 0; x < 16; x++) {
                const color = (line >> 15 - x & 1) + 2 * (line >>> 31 - x & 1);
                if (!color) continue;
                context.fillStyle = palette[color - 1];
                context.fillRect(x, y, 1, 1);
            }
        }
    });
</script>

<SiPanel name="sprites">
    {#snippet controls()}
        <div role="tablist" aria-label="Sprites" class="su-bezel su-fill divide-widget-border flex min-w-0 flex-1 divide-x overflow-hidden">
            {#each Array(8).keys() as nr}
                <button role="tab" aria-selected={nr === inspector.selectedSprite} onclick={() => inspector.select({ selectedSprite: nr })}
                        class="h-5 flex-1 {nr === inspector.selectedSprite ? 'su-fill-accent text-accent-text' : 'active:su-fill-down'}">{nr}</button>
            {/each}
        </div>
    {/snippet}
    <div class="flex h-full min-h-64 min-w-95 gap-3">
        <SiSection title="Sprite {inspector.selectedSprite}" class="flex-1">
            <div bind:clientWidth={width} class="bg-inset border-inset-border min-h-0 flex-1 overflow-x-hidden overflow-y-auto rounded-su border">
                <div role="img" aria-label="Sprite" class="relative mx-auto bg-neutral-500 {spriteData.length ? '' : 'hidden'}" style:width="{16 * cell + 1}px" style:height="{spriteData.length * cell + 1}px">
                    <canvas bind:this={canvas} class="absolute inset-0 [image-rendering:pixelated]" style:width="{16 * cell}px" style:height="{spriteData.length * cell}px"></canvas>
                    <div class="absolute inset-0 opacity-50" style:background-size="{cell}px {cell}px" style:background-image="linear-gradient(to right, #404040 1px, transparent 1px), linear-gradient(to bottom, #404040 1px, transparent 1px)"></div>
                </div>
            </div>
            <div class="text-small flex items-center gap-1"><span class="mr-auto">V:</span><SiValue name="V start" value={sprite.top} digits={4} small hidesName />-<SiValue name="V stop" value={sprite.bottom} digits={4} small hidesName /></div>
            <div class="flex items-center justify-between"><SiValue name="H" value={sprite.x} digits={4} small /><SiLight name="Attached" on={sprite.attached} small /></div>
        </SiSection>
        <div class="flex w-52 shrink-0 flex-col gap-2">
            <SiSection title="Registers">
                <div class="text-small grid grid-cols-[auto_repeat(4,auto)] items-center justify-between gap-x-1 gap-y-0.75">
                    <span title="The sprites that were visible in the latest frame">Armed</span>
                    {#each ['DATA', 'DATB', 'POS', 'CTL'] as name}<span class="text-center">{name}</span>{/each}
                    {#each denise.sprites as { registers, armed }, nr}
                        <SiLight name={String(nr)} on={armed} small />
                        {#each registers as value, i}<SiValue name="SPR{nr}{['DATA', 'DATB', 'POS', 'CTL'][i]}" {value} digits={4} small hidesName />{/each}
                    {/each}
                </div>
            </SiSection>
            <SiSection title="Collisions">
                <div class="grid grid-cols-2 gap-x-3 gap-y-0.75">
                    <SiValue name="CLXDAT" value={denise.clxdat} digits={4} small /><SiValue name="CLXCON" value={denise.clxcon} digits={4} small />
                    <span></span><SiValue name="CLXCON2" value={denise.clxcon2} digits={4} small />
                </div>
            </SiSection>
        </div>
    </div>
</SiPanel>
