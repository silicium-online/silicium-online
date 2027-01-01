<!-- See SiAmDeniseSprPanel.qml. Like the Agnus panel, this one is made for the full height of a column.
     The picture of the selected sprite fills the rest. -->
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
    <div class="flex h-full max-w-140 min-h-130 min-w-95 flex-col gap-5">
        <SiSection title="Registers" class="gap-1.5!">
            <div class="grid grid-cols-[1fr_repeat(4,auto)] items-center gap-x-4 gap-y-1.5">
                <span title="The sprites that were visible in the latest frame">Armed</span>
                {#each ['DATA', 'DATB', 'POS', 'CTL'] as name}<span class="text-center">{name}</span>{/each}
                {#each denise.sprites as { registers, armed }, nr}
                    <SiLight name="Sprite {nr}" on={armed} />
                    {#each registers as value, i}<SiValue name="SPR{nr}{['DATA', 'DATB', 'POS', 'CTL'][i]}" {value} digits={4} hidesName />{/each}
                {/each}
            </div>
        </SiSection>
        <div class="grid min-h-0 flex-1 grid-cols-2 gap-x-4">
            <SiSection title="Sprite {inspector.selectedSprite}" class="min-h-0 gap-1.5!">
                <div bind:clientWidth={width} class="bg-inset border-inset-border min-h-0 flex-1 overflow-x-hidden overflow-y-auto rounded-su border">
                    <div role="img" aria-label="Sprite" class="relative mx-auto bg-neutral-500 {spriteData.length ? '' : 'hidden'}" style:width="{16 * cell + 1}px" style:height="{spriteData.length * cell + 1}px">
                        <canvas bind:this={canvas} class="absolute inset-0 [image-rendering:pixelated]" style:width="{16 * cell}px" style:height="{spriteData.length * cell}px"></canvas>
                        <div class="absolute inset-0 opacity-50" style:background-size="{cell}px {cell}px" style:background-image="linear-gradient(to right, #404040 1px, transparent 1px), linear-gradient(to bottom, #404040 1px, transparent 1px)"></div>
                    </div>
                </div>
            </SiSection>
            <div class="flex min-w-0 flex-col gap-5">
                <SiSection title="Position" class="gap-1.5!">
                    <SiValue name="V start" value={sprite.top} digits={4} />
                    <SiValue name="V stop" value={sprite.bottom} digits={4} />
                    <SiValue name="H" value={sprite.x} digits={4} />
                    <div class="mt-1"><SiLight name="Attached" on={sprite.attached} /></div>
                </SiSection>
                <SiSection title="Collisions" class="gap-1.5!">
                    <SiValue name="CLXDAT" value={denise.clxdat} digits={4} />
                    <SiValue name="CLXCON" value={denise.clxcon} digits={4} />
                    <SiValue name="CLXCON2" value={denise.clxcon2} digits={4} />
                </SiSection>
            </div>
        </div>
    </div>
</SiPanel>
