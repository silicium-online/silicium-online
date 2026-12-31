<!-- Shows how the mouse moves, and which buttons are pressed (see MouseVisualizer.qml) -->
<script lang="ts">
    import SuSlider from '../../sulfur/SuSlider.svelte';
    import SuSymbol from '../../sulfur/SuSymbol.svelte';
    import RecordButton from './RecordButton.svelte';
    import { preferences } from '../../preferences.svelte';

    const sensitivity = $derived(preferences.controls.mouseSensitivity);

    const full = 10;                                            // The distance per screen refresh that fills a bar
    let speed = $state.raw({ x: 0, y: 0 });
    let buttons = $state(0);                                    // A bit for each button
    let distance = { x: 0, y: 0 };                              // Covered since the last screen refresh

    function onpointermove(e: PointerEvent) {
        distance.x += e.movementX * sensitivity / 100;
        distance.y += e.movementY * sensitivity / 100;
        if (buttons) buttons = e.buttons;                       // Browsers don't report further buttons in any other way
    }

    $effect(() => {
        let frame = 0;
        // The bars go back slowly. Otherwise, they would flicker.
        const follow = (old: number, value: number) => {
            const rest = old * 0.85;
            return Math.abs(value) >= Math.abs(rest) ? value : Math.abs(rest) < 0.05 ? 0 : rest;
        };
        const update = () => {
            const [x, y] = [follow(speed.x, distance.x), follow(speed.y, distance.y)];
            distance = { x: 0, y: 0 };
            if (x !== speed.x || y !== speed.y) speed = { x, y };
            frame = requestAnimationFrame(update);
        };
        frame = requestAnimationFrame(update);
        return () => cancelAnimationFrame(frame);
    });

    const pressed = (nr: number) => !!(buttons & [1, 4, 2][nr]);        // Left, middle, right
</script>

<svelte:window {onpointermove} onpointerup={(e) => buttons = e.buttons} onpointercancel={() => buttons = 0} onblur={() => buttons = 0} />

{#snippet bar(value: number, isVertical: boolean, isReversed: boolean)}
    {const size = $derived(`${Math.max(0, Math.min(1, value / full)) * 100}%`)}
    <div class="bg-surface relative {isVertical ? 'h-12.5 w-6.5' : 'h-6.5 w-12.5'}">
        <div class="bg-accent absolute {isVertical ? `inset-x-0 ${isReversed ? 'bottom-0' : 'top-0'}` : `inset-y-0 ${isReversed ? 'right-0' : 'left-0'}`}"
             style:height={isVertical ? size : null} style:width={isVertical ? null : size}></div>
    </div>
{/snippet}

<div class="flex flex-col items-center">
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="flex touch-none flex-col items-center px-6 pt-5 pb-3" oncontextmenu={(e) => e.preventDefault()}
         onpointerdown={(e) => { buttons = e.buttons; if (e.button === 1) e.preventDefault(); }}
         onmousedown={(e) => { if (e.button === 1) e.preventDefault(); }}>
        <div class="flex gap-1.5">
            {#each ['Left', 'Middle', 'Right'] as name, nr (name)}<RecordButton {name} top={name} pressed={pressed(nr)} />{/each}
        </div>
        <div class="text-tiny text-secondary mt-4 grid grid-cols-[1fr_auto_1fr] place-items-center gap-1 tabular-nums" aria-hidden="true">
            <span class="col-start-2">{speed.y.toFixed(2)}</span>
            <div class="col-start-2">{@render bar(-speed.y, true, true)}</div>
            <div class="col-start-1 flex items-center gap-1.5 justify-self-end"><span class="w-8 text-right">{speed.x.toFixed(2)}</span>{@render bar(-speed.x, false, true)}</div>
            <span class="text-tertiary flex"><SuSymbol symbol="arrows-out-cardinal" size={36} /></span>
            <div class="flex items-center gap-1.5 justify-self-start">{@render bar(speed.x, false, false)}<span class="w-8">{speed.x.toFixed(2)}</span></div>
            <div class="col-start-2">{@render bar(speed.y, true, false)}</div>
            <span class="col-start-2">{speed.y.toFixed(2)}</span>
        </div>
    </div>
    <div class="text-small text-secondary flex flex-col items-center gap-0.5 tabular-nums">
        <span>{(sensitivity / 100).toFixed(2)}</span>
        <div class="flex items-center gap-1.5">
            0.5
            <SuSlider name="Sensitivity" class="w-35" min={50} max={150} step={5} value={sensitivity} text=""
                      onmoved={(mouseSensitivity) => preferences.set('controls', { mouseSensitivity })} />
            1.5
        </div>
        <span>Sensitivity</span>
    </div>
</div>
