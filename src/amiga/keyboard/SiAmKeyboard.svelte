<!-- The virtual keyboard (see SiAmKeyboardPanel.qml and SiAmKeyboardIconBar.qml) -->
<script lang="ts" module>
    // Remembered until the page is closed
    let model = $state<'a500' | 'a1000'>('a500');
    let iso = $state(false);
</script>

<script lang="ts">
    import SiKeyboardSheet from '../../emulator/SiKeyboardSheet.svelte';
    import SiKeyCap from '../../emulator/SiKeyCap.svelte';
    import { VirtualKeyboard } from '../../emulator/virtual-keyboard.svelte';
    import { capsLock, isQualifier, keysOf, symbols } from './layouts';
    import { useAmiga } from '../context';
    import logo from '../../assets/amiga-a.png';

    const { amiga } = useAmiga();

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
    const keyboard = new VirtualKeyboard({ isDown, pressKey: (code, down) => amiga.pressKey(code, down), isQualifier, isLock: (code) => code === capsLock },
                                         () => { if (!docked) onclose(); });       // Uncover the screen
    $effect(() => () => keyboard.close());
</script>

{#snippet option(text: string, checked: boolean, select: () => void)}
    <button tabindex="-1" role="radio" aria-checked={checked} onclick={select}
            class="text-small px-1.5 py-1 {checked ? 'text-accent' : 'text-tertiary'}">{text}</button>
{/snippet}

<SiKeyboardSheet {docked}>
    {#snippet header()}
        <div role="radiogroup" aria-label="Keyboard">
            {@render option('A500', model === 'a500', () => model = 'a500')}
            {@render option('A1000', model === 'a1000', () => model = 'a1000')}
        </div>
        <div class="bg-tertiary h-3 w-px"></div>
        <div role="radiogroup" aria-label="Layout">
            {@render option('ANSI', !iso, () => iso = false)}
            {@render option('ISO', iso, () => iso = true)}
        </div>
    {/snippet}
    <div class="relative" style:width="{right * scaleX}px" style:height="{bottom * scaleY}px">
        {#each keys as key (`${model} ${iso} ${key.code}`)}
            <SiKeyCap label={key.label} vertical={key.height > key.width && !key.notch} symbol={key.code === capsLock && docked ? 'arrow-fat-line-up' : symbols[key.label]}
                      image={key.label === 'Amiga' ? logo : undefined}
                      x={(key.x - origin) * scaleX + gap / 2} y={(key.y - origin) * scaleY + gap / 2}
                      width={key.width * scaleX - gap} height={key.height * scaleY - gap}
                      notch={key.notch && { ...key.notch, width: key.notch.width * scaleX, height: key.notch.height * scaleY }}
                      down={isDown(key.code)}
                      onpress={() => keyboard.press(key.code)} onrelease={(pointerType) => keyboard.release(key.code, pointerType)} ontoggle={() => keyboard.toggle(key.code)} />
        {/each}
    </div>
</SiKeyboardSheet>
