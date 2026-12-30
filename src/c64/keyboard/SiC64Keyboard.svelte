<!-- The virtual keyboard (see SiC64KeyboardPanel.qml and SiC64KeyboardIconBar.qml) -->
<script lang="ts">
    import SiKeyboardSheet from '../../emulator/SiKeyboardSheet.svelte';
    import SiKeyCap from '../../emulator/SiKeyCap.svelte';
    import { VirtualKeyboard } from '../../emulator/virtual-keyboard.svelte';
    import { commodore, control, isGraphics, isQualifier, keysOf, labelOf, leftShift, rightShift, shiftLock, symbols, type Modifiers } from './layout';
    import { useC64 } from '../context';
    import logo from '../../assets/chicken-lips.svg';

    const { c64 } = useC64();

    // The available space
    let { width, height, onclose }: { width: number, height: number, onclose: () => void } = $props();

    const gap = 2;

    // On a phone, the keyboard is narrower and the keys are higher than wide
    const docked = $derived(width < 640);
    const right = $derived(docked ? 16.5 : 19.5);
    const bottom = $derived(docked ? 6 : 5);
    const scaleX = $derived(Math.min(40, (width - (docked ? 12 : 34)) / right));
    const scaleY = $derived(Math.min(docked ? 36 : 40, docked ? (height / 2 - 40) / bottom : (height - 64) / bottom));

    const isDown = (nr: number) => c64.keysDown.includes(nr);
    const keyboard = new VirtualKeyboard({ isDown, pressKey: (nr, down) => c64.pressKey(nr, down), isQualifier, isLock: (nr) => nr === shiftLock },
                                         () => { if (!docked) onclose(); });       // Uncover the screen
    $effect(() => () => keyboard.close());

    // Selects the labels of the keys. Without this, the graphics characters are only seen while Shift is held down.
    // Keys pressed on a real keyboard have no effect, because the labels would change all the time.
    const preview = $state<Modifiers>({ shift: false, commodore: false, control: false, lowercase: false });
    const { qualifiers } = keyboard;
    const modifiers = $derived<Modifiers>({
        shift: preview.shift || qualifiers.has(leftShift) || qualifiers.has(rightShift) || isDown(shiftLock),
        commodore: preview.commodore || qualifiers.has(commodore),
        control: preview.control || qualifiers.has(control),
        lowercase: preview.lowercase
    });
    const keys = $derived(keysOf(docked).map((key) => ({ ...key, name: key.label, label: labelOf(key, modifiers) })));
</script>

{#snippet option(text: string, name: keyof Modifiers)}
    <button tabindex="-1" role="switch" aria-checked={preview[name]} onclick={() => preview[name] = !preview[name]}
            class="text-small px-1 py-1 {preview[name] ? 'text-accent' : 'text-tertiary'}">{text}</button>
{/snippet}

<SiKeyboardSheet {docked}>
    {#snippet header()}
        {@render option('SHIFT', 'shift')}
        <div class="bg-tertiary h-3 w-px"></div>
        {@render option('COMMODORE', 'commodore')}
        <div class="bg-tertiary h-3 w-px"></div>
        {@render option('CONTROL', 'control')}
        <div class="bg-tertiary h-3 w-px"></div>
        {@render option('LOWER CASE', 'lowercase')}
    {/snippet}
    <div class="relative" style:width="{right * scaleX}px" style:height="{bottom * scaleY}px">
        {#each keys as key (key.nr)}
            <SiKeyCap label={key.label} name={key.nr === commodore ? 'Commodore' : key.name} font={isGraphics(key.label) ? 'C64 Pro Mono' : undefined}
                      symbol={key.nr === shiftLock && docked ? 'arrow-fat-line-up' : symbols[key.label]} image={key.nr === commodore ? logo : undefined}
                      x={key.x * scaleX + gap / 2} y={key.y * scaleY + gap / 2} width={key.width * scaleX - gap} height={scaleY - gap}
                      down={isDown(key.nr)}
                      onpress={() => keyboard.press(key.nr)} onrelease={(pointerType) => keyboard.release(key.nr, pointerType)} ontoggle={() => keyboard.toggle(key.nr)} />
        {/each}
    </div>
</SiKeyboardSheet>
