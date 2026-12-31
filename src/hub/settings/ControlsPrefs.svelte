<!-- The settings for the mouse and the keyboard (see ControlsPrefs.qml and DevicesPrefs.qml) -->
<script lang="ts">
    import SuSettingsSection from '../../sulfur/SuSettingsSection.svelte';
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import SuSlider from '../../sulfur/SuSlider.svelte';
    import SuHelp from '../../sulfur/SuHelp.svelte';
    import PrefPage from './PrefPage.svelte';
    import { preferences, type KeySet } from '../../preferences.svelte';
    import { assignKey, isUsable, keyName, stickActions } from '../../emulator/key-sets.svelte';

    const values = $derived(preferences.controls);
    const sets: { set: KeySet, header: string }[] = [{ set: 'keys', header: 'KEYMAP 1' }, { set: 'keys2', header: 'KEYMAP 2' }];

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
</PrefPage>
