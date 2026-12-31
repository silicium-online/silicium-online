<!-- The settings for the mouse, the keyboard, and the game pads (see ControlsPrefs.qml and DevicesPrefs.qml) -->
<script lang="ts">
    import { untrack } from 'svelte';
    import SuSettingsSection from '../../sulfur/SuSettingsSection.svelte';
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import SuSlider from '../../sulfur/SuSlider.svelte';
    import SuSymbol from '../../sulfur/SuSymbol.svelte';
    import type { Icon } from '../../sulfur/icons';
    import SuHelp from '../../sulfur/SuHelp.svelte';
    import PrefPage from './PrefPage.svelte';
    import { preferences, type KeySet, type StickAction } from '../../preferences.svelte';
    import { gamepads } from '../../emulator/gamepads.svelte';
    import { assignKey, isUsable, keyName, stickActions } from '../../emulator/key-sets.svelte';

    const values = $derived(preferences.controls);
    const sets: { set: KeySet, header: string }[] = [{ set: 'keys', header: 'KEYMAP 1' }, { set: 'keys2', header: 'KEYMAP 2' }];

    const symbols: Partial<Record<StickAction, Icon>> = { up: 'arrow-up', down: 'arrow-down', left: 'arrow-left', right: 'arrow-right' };

    // The buttons that are held down on each game pad
    let held = $state.raw<ReadonlySet<StickAction>[]>([]);
    $effect(() => {
        let frame = 0;
        const update = () => {
            const current = gamepads.list.map(({ index }) => gamepads.read(index));
            const describe = (pads: ReadonlySet<StickAction>[]) => pads.map((pad) => [...pad].join()).join('|');
            if (describe(current) !== describe(untrack(() => held))) held = current;
            frame = requestAnimationFrame(update);
        };
        update();
        return () => cancelAnimationFrame(frame);
    });

    let recorded = $state('');              // The button that waits for a key

    function onkeydown(e: KeyboardEvent, set: KeySet, nr: number) {
        if (!recorded || e.metaKey || e.ctrlKey) return;
        e.preventDefault();                 // Escape would close the window, too
        if (e.repeat || e.code !== 'Escape' && !isUsable(e)) return;
        if (e.code !== 'Escape') assignKey(set, nr, e);
        recorded = '';
    }
</script>

<PrefPage heading="Controls Settings" group="controls">
    <div class="grid md:grid-cols-2">
        <SuSettingsSection header="MOUSE">
            <SuHelp text="Determines how fast the mouse moves inside the emulator. This also applies if you move it with your finger on a touch screen.">
                <SuSlider label="Sensitivity" class="flex-1" min={50} max={150} step={5} value={values.mouseSensitivity} text="{values.mouseSensitivity} %"
                          onmoved={(mouseSensitivity) => preferences.set('controls', { mouseSensitivity })} />
            </SuHelp>
        </SuSettingsSection>
        <SuSettingsSection header="C64 KEYBOARD">
            <SuHelp text={'"Symbolic" types the character that is printed on your key. "Positional" presses the key at the same place of the C64 keyboard, which helps with some games. Left Alt is the Commodore key then, Tab is Control, and Esc is Run/Stop.'}>
                <SuComboBox label="Key mapping" class="flex-1" value={values.c64KeyMap} onselect={(c64KeyMap) => preferences.set('controls', { c64KeyMap })}
                            items={[{ text: 'Symbolic', value: 'symbolic' }, { text: 'Positional', value: 'positional' }]} />
            </SuHelp>
        </SuSettingsSection>
        {#each sets as { set, header } (set)}
            <SuSettingsSection {header}>
                <div class="flex flex-col gap-1.5">
                    {#each stickActions as { action, name }, nr (action)}
                        {const id = $derived(`${set}-${action}`)}
                        {const key = $derived(keyName(values[set][nr].code, values[set][nr].label))}
                        <div class="flex items-center gap-1">
                            <span class="w-20 shrink-0">{name}:</span>
                            <button aria-label="{header}, {name}: {recorded === id ? 'Press a key' : key}" aria-pressed={recorded === id}
                                    class="su-bezel h-6 w-30 truncate px-2 {recorded === id ? 'su-fill-accent text-accent-text' : 'su-fill active:su-fill-down'}"
                                    onclick={(e) => { e.currentTarget.focus(); recorded = recorded === id ? '' : id; }}
                                    onkeydown={(e) => onkeydown(e, set, nr)} onkeyup={(e) => { if (e.code === 'Space') e.preventDefault(); }}
                                    onblur={() => { if (recorded === id) recorded = ''; }}>{recorded === id ? 'Press a key...' : key}</button>
                        </div>
                    {/each}
                </div>
            </SuSettingsSection>
        {/each}
    </div>
    <p class="text-tertiary px-3 pb-3">Click a button and press the new key. To use a keymap, select it for a control port in the toolbar of an emulator.</p>
    <section class="p-3">
        <h3 class="text-tertiary mb-2 font-bold">GAME PADS</h3>
        {#each gamepads.list as { index, name, isStandard }, nr (index)}
            <div class="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                <span class="flex min-w-0 items-center gap-1.5"><SuSymbol symbol="game-controller" size={18} /><span class="truncate">{name}</span></span>
                <span class="flex gap-1" role="group" aria-label="{name}: Button test">
                    {#each stickActions as { action, name } (action)}
                        {const symbol = $derived(symbols[action])}
                        {const down = $derived(!!held[nr]?.has(action))}
                        <span aria-label="{name}{down ? ', pressed' : ''}" role="img"
                              class="border-surface-border flex h-5.5 min-w-6 items-center justify-center rounded-su border px-1 {down ? 'bg-accent text-accent-text' : 'bg-inset'}">
                            {#if symbol}<SuSymbol {symbol} size={14} />{:else}{name}{/if}
                        </span>
                    {/each}
                </span>
            </div>
            {#if !isStandard}<p class="text-tertiary mb-2">The browser doesn't know this model, so some of its controls may not work.</p>{/if}
        {/each}
        <p class="text-tertiary">
            {gamepads.list.length ? 'Move the stick or press a button to test it. To use a game pad, select it for a control port, too.'
                                  : 'Connect a game pad and press one of its buttons. The browser hides it until then.'}
        </p>
    </section>
</PrefPage>
