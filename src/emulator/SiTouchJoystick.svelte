<!-- The on-screen joystick. The left thumb moves the stick, the right one presses the fire button. It is placed below the
     screen if there is enough space, and covers the lower corners otherwise. -->
<script lang="ts">
    import { onMount } from 'svelte';

    let { width, height, onmove, onturn, onfire }: {
        width: number, height: number,                  // The available space
        onmove: (x: number, y: number) => void,         // The values are -1, 0, or 1
        onturn?: (dx: number) => void,                  // Set if the stick works like the knob of a paddle
        onfire: (down: boolean) => void
    } = $props();

    const radius = 60;                                  // The size of the base
    const deadZone = 16;                                // The distance the thumb has to move before something happens
    const slope = Math.tan(Math.PI / 8);                // Divides the circle into eight directions of the same size

    const below = $derived(height - width * 3 / 4);
    const docked = $derived(below >= 180);

    let zoneWidth = $state(0);
    let zoneHeight = $state(0);
    const home = $derived(docked ? { x: zoneWidth / 2, y: zoneHeight / 2 } : { x: Math.min(zoneWidth / 2, radius + 14), y: zoneHeight - radius - 14 });

    let pointer = $state<number>();                     // The finger on the stick
    let center = $state.raw({ x: 0, y: 0 });
    let knob = $state.raw({ x: 0, y: 0 });              // Relative to the center
    let fingers = $state.raw<number[]>([]);             // The fingers on the fire button
    const base = $derived(pointer === undefined ? home : center);

    function onstickdown(e: PointerEvent & { currentTarget: HTMLElement }) {
        if (pointer !== undefined || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        pointer = e.pointerId;

        // The base moves to the thumb, unless the thumb has already hit it
        const { x, y } = positionOf(e);
        const clamp = (value: number, max: number) => Math.max(radius, Math.min(max - radius, value));
        center = Math.hypot(x - home.x, y - home.y) <= radius ? home : { x: clamp(x, zoneWidth), y: clamp(y, zoneHeight) };
        if (onturn) knob = { x: x - center.x, y: 0 }; else follow(x, y);
    }

    function positionOf(e: PointerEvent & { currentTarget: HTMLElement }) {
        const { left, top } = e.currentTarget.getBoundingClientRect();
        return { x: e.clientX - left, y: e.clientY - top };
    }

    function onstickmove(e: PointerEvent & { currentTarget: HTMLElement }) {
        if (e.pointerId !== pointer) return;
        const { x, y } = positionOf(e);
        if (!onturn) return follow(x, y);
        const dx = x - center.x - knob.x;
        knob = { x: knob.x + dx, y: 0 };
        onturn(dx);
    }

    function follow(x: number, y: number) {

        let [dx, dy] = [x - center.x, y - center.y];
        const distance = Math.hypot(dx, dy);

        // If the thumb leaves the base, it drags the base along. This way, the direction can be reversed quickly.
        if (distance > radius) {
            const scale = radius / distance;
            center = { x: x - dx * scale, y: y - dy * scale };
            [dx, dy] = [dx * scale, dy * scale];
        }
        knob = { x: dx, y: dy };
        if (distance < deadZone) return onmove(0, 0);
        onmove(Math.abs(dx) > Math.abs(dy) * slope ? Math.sign(dx) : 0, Math.abs(dy) > Math.abs(dx) * slope ? Math.sign(dy) : 0);
    }

    function onstickup(e: PointerEvent) {
        if (e.pointerId !== pointer) return;
        pointer = undefined;
        knob = { x: 0, y: 0 };
        onmove(0, 0);
    }

    function onfiredown(e: PointerEvent & { currentTarget: HTMLElement }) {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        fingers = [...fingers, e.pointerId];
        onfire(true);
    }

    function onfireup(e: PointerEvent) {
        fingers = fingers.filter((id) => id !== e.pointerId);
        if (fingers.length === 0) onfire(false);
    }

    // Release everything when the joystick disappears
    onMount(() => () => { onmove(0, 0); onfire(false); });

    const zone = $derived('pointer-events-auto absolute bottom-0 touch-none ' + (docked ? 'h-full w-1/2' : 'h-3/4 w-2/5'));
</script>

<!-- The screen must keep the focus -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_no_static_element_interactions -->
<div role="group" aria-label="On-Screen Joystick" class={docked ? 'relative shrink-0 bg-black' : 'pointer-events-none absolute inset-0'}
     style:height={docked ? `${Math.min(below, 320)}px` : undefined}
     onmousedown={(e) => e.preventDefault()} oncontextmenu={(e) => e.preventDefault()}>
    <div class="{zone} left-0" bind:clientWidth={zoneWidth} bind:clientHeight={zoneHeight}
         onpointerdown={onstickdown} onpointermove={onstickmove} onlostpointercapture={onstickup}>
        <div class="absolute rounded-full border-2 border-white/40 bg-white/10" style:width="{2 * radius}px" style:height="{2 * radius}px"
             style:left="{base.x - radius}px" style:top="{base.y - radius}px"></div>
        <div class="absolute size-14 rounded-full border-2 border-white/50 {pointer === undefined ? 'bg-white/30' : 'bg-white/60'}"
             style:left="{base.x - 28 + (onturn ? Math.max(-radius, Math.min(radius, knob.x)) : knob.x)}px" style:top="{base.y - 28 + knob.y}px"></div>
    </div>
    <div class="{zone} right-0" onpointerdown={onfiredown} onlostpointercapture={onfireup}>
        <div class="absolute size-22 rounded-full border-2 border-white/50 {fingers.length > 0 ? 'bg-red-500/80' : 'bg-red-600/40'}
                    {docked ? 'top-1/2 left-1/2 -translate-1/2' : 'right-7 bottom-7.5'}"></div>
    </div>
</div>
