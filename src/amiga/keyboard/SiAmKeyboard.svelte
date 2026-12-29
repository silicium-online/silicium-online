<!-- The virtual keyboard (see SiAmKeyboardPanel.qml and SiAmKeyboardIconBar.qml) -->
<script lang="ts" module>
    // Remembered until the page is closed
    let model = $state<'a500' | 'a1000'>('a500');
    let iso = $state(false);
</script>

<script lang="ts">
    import SiKeyboardSheet from '../../emulator/SiKeyboardSheet.svelte';
    import SiKeyCap from '../../emulator/SiKeyCap.svelte';
    import { amiga } from '../amiga.svelte';
    import { capsLock, isQualifier, keysOf, symbols } from './layouts';
    import logo from '../../assets/amiga-a.png';

    // The available space
    let { width, height, onclose }: { width: number, height: number, onclose: () => void } = $props();

    const gap = 2;
    const origin = 20;                          // The position of the first key

    // There is no space for the numeric keypad on a phone. In exchange, the keys are higher than wide.
    const docked = $derived(width < 640);
    const keys = $derived(keysOf(model, iso, !docked));
    const right = $derived(Math.max(...keys.map((key) => key.x + key.width)) - origin);
    const bottom = $derived(Math.max(...keys.map((key) => key.y + key.height)) - origin);
    const scaleX = $derived(Math.min(0.85, (width - (docked ? 12 : 34)) / right));
    const scaleY = $derived(docked ? Math.min(1, (height / 2 - 40) / bottom) : Math.min(0.85, (height - 64) / bottom));

    const isDown = (code: number) => amiga.keysDown.includes(code);
    const held = new Set<number>();             // Keys to be released when the keyboard is closed
    const qualifiers = new Set<number>();       // Qualifiers to be released after the next key

    $effect(() => () => { for (const code of [...held, ...qualifiers]) amiga.pressKey(code, false); });

    const toggle = (code: number) => amiga.pressKey(code, !isDown(code));

    // Qualifiers stay down until another key has been pressed, because a mouse can't press two keys at once
    function press(code: number) {
        if (code === capsLock) return toggle(code);
        if (isQualifier(code)) {
            if (isDown(code)) qualifiers.delete(code); else qualifiers.add(code);
            return toggle(code);
        }
        held.add(code);
        amiga.pressKey(code, true);
    }

    function release(code: number, pointerType: string) {
        if (!held.delete(code)) return;
        amiga.pressKey(code, false);
        for (const qualifier of qualifiers) amiga.pressKey(qualifier, false);
        qualifiers.clear();

        // Uncover the screen. With a finger, more keys are likely to follow.
        if (pointerType === 'mouse' && !docked) onclose();
    }
</script>

{#snippet option(text: string, checked: boolean, select: () => void)}
    <button tabindex="-1" role="radio" aria-checked={checked} onclick={select}
            class="text-small px-1.5 py-1 {checked ? 'text-accent' : 'text-tertiary'}">{text}</button>
{/snippet}

<SiKeyboardSheet {docked}>
    <div class="relative flex w-full items-center justify-center gap-2">
        <div role="radiogroup" aria-label="Keyboard">
            {@render option('A500', model === 'a500', () => model = 'a500')}
            {@render option('A1000', model === 'a1000', () => model = 'a1000')}
        </div>
        <div class="bg-tertiary h-3 w-px"></div>
        <div role="radiogroup" aria-label="Layout">
            {@render option('ANSI', !iso, () => iso = false)}
            {@render option('ISO', iso, () => iso = true)}
        </div>
        {#if !docked}
            <span class="text-tertiary text-tiny absolute right-0 hidden [@media(hover:hover)]:block">Right-click to hold a key</span>
        {/if}
    </div>
    <div class="relative" style:width="{right * scaleX}px" style:height="{bottom * scaleY}px">
        {#each keys as key (`${model} ${iso} ${key.code}`)}
            <SiKeyCap label={key.label} vertical={key.height > key.width && !key.notch} symbol={key.code === capsLock && docked ? 'arrow-fat-line-up' : symbols[key.label]}
                      image={key.label === 'Amiga' ? logo : undefined}
                      x={(key.x - origin) * scaleX + gap / 2} y={(key.y - origin) * scaleY + gap / 2}
                      width={key.width * scaleX - gap} height={key.height * scaleY - gap}
                      notch={key.notch && { ...key.notch, width: key.notch.width * scaleX, height: key.notch.height * scaleY }}
                      down={isDown(key.code)}
                      onpress={() => press(key.code)} onrelease={(pointerType) => release(key.code, pointerType)} ontoggle={() => toggle(key.code)} />
        {/each}
    </div>
</SiKeyboardSheet>
