<!-- A key of a virtual keyboard (see KeyCap.qml). The Return key of the Amiga lacks a corner. -->
<script lang="ts">
    import SuSymbol from '../sulfur/SuSymbol.svelte';
    import type { Icon } from '../sulfur/icons';

    let { label, name = label, vertical = false, font, symbol, image, x, y, width, height, notch, down, onpress, onrelease, ontoggle }: {
        label: string, name?: string, vertical?: boolean, font?: string, symbol?: Icon, image?: string,
        x: number, y: number, width: number, height: number,
        notch?: { width: number, height: number, atBottom: boolean },
        down: boolean,
        onpress: () => void,
        onrelease: (pointerType: string) => void,
        ontoggle: () => void                                    // The right mouse button has been pressed
    } = $props();

    let held = $state(false);
    const pressed = $derived(held || down);
    const id = $props.id();

    // The largest font that fits
    const fontSize = $derived.by(() => {
        const space = (vertical ? height : width) - 5;
        const length = 0.72 * Math.max(...label.split('\n').map((line) => line.length));
        return (label.includes('\n') ? [10] : [13, 11, 10]).find((size) => size * length <= space) ?? space / length;
    });

    // The outline of a key with a missing corner. The border lies inside.
    const outline = $derived.by(() => {
        if (!notch) return '';
        const [l, t, r, b, n] = [0.5, 0.5, width - 0.5, height - 0.5, notch.width];
        const corner = (dx: number, dy: number) => `a4 4 0 0 1 ${dx} ${dy}`;
        if (notch.atBottom) {
            const m = height - notch.height;
            return `M${l + 4} ${t}H${r - 4}${corner(4, 4)}V${b - 4}${corner(-4, 4)}H${n + 4}${corner(-4, -4)}V${m}H${l + 4}${corner(-4, -4)}V${t + 4}${corner(4, -4)}Z`;
        }
        const m = notch.height;
        return `M${n + 4} ${t}H${r - 4}${corner(4, 4)}V${b - 4}${corner(-4, 4)}H${l + 4}${corner(-4, -4)}V${m + 4}${corner(4, -4)}H${n}V${t + 4}${corner(4, -4)}Z`;
    });

    function onpointerdown(e: PointerEvent) {
        if (e.button === 2) return ontoggle();
        if (e.button !== 0) return;

        // Report the release, even if the pointer has left the key
        (e.currentTarget as Element).setPointerCapture(e.pointerId);
        held = true;
        onpress();
    }

    function onlostpointercapture(e: PointerEvent) {
        if (!held) return;
        held = false;
        onrelease(e.pointerType);
    }
</script>

<button tabindex="-1" aria-label={name.replace('\n', ' ') || 'Space'} aria-pressed={pressed} {onpointerdown} {onlostpointercapture}
        class="absolute flex touch-none items-center justify-center leading-none whitespace-pre
               {pressed ? 'text-accent-text' : ''} {notch ? '' : pressed ? 'su-bezel su-fill-accent-down' : 'su-bezel su-fill'}"
        style:left="{x}px" style:top="{y}px" style:width="{width}px" style:height="{height}px" style:font-size="{fontSize}px" style:font-family={font}>
    {#if notch}
        <svg class="absolute inset-0 size-full drop-shadow-[1px_1px_0.5px_#00000040]" aria-hidden="true">
            <linearGradient {id} x2="0" y2="1">
                <stop stop-color={pressed ? 'var(--su-accent-elevated-top)' : 'var(--su-widget-top)'} />
                <stop offset="1" stop-color={pressed ? 'var(--su-accent-elevated-bottom)' : 'var(--su-widget-bottom)'} />
            </linearGradient>
            <path d={outline} fill="url(#{id})" stroke="var(--su-widget-border)" />
        </svg>
    {/if}
    <span class="relative" style:top="{notch ? (notch.atBottom ? -0.5 : 0.5) * notch.height : 0}px">
        {#if image}
            <span class="block bg-current" style:width="{width * 0.6}px" style:height="{height * 0.45}px" style:mask={`url("${image}") center / contain no-repeat`}></span>
        {:else if symbol}
            <SuSymbol {symbol} size={Math.min(20, 1.1 * width)} />
        {:else}
            <span class="block text-center {vertical ? '-rotate-90' : ''}">{label}</span>
        {/if}
    </span>
</button>
