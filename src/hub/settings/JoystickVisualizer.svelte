<!-- Shows the state of a keymap or a game pad. The keys of a keymap can be changed (see JoystickVisualizer.qml). -->
<script lang="ts">
    import SuSymbol from '../../sulfur/SuSymbol.svelte';
    import type { Icon } from '../../sulfur/icons';
    import RecordButton from './RecordButton.svelte';
    import { preferences, type KeySet } from '../../preferences.svelte';
    import { gamepads } from '../../emulator/gamepads.svelte';
    import { assignKey, isUsable, keyActions, keyName, removeKey, stickActions, type KeyAction } from '../../emulator/key-sets.svelte';

    // Either a keymap or the number of a game pad
    let { set, pad }: { set?: KeySet, pad?: number } = $props();

    const symbols: Partial<Record<KeyAction, Icon>> = { up: 'arrow-up', down: 'arrow-down', left: 'arrow-left', right: 'arrow-right' };
    const places: Partial<Record<KeyAction, string>> = { up: 'top', down: 'bottom', left: 'left', right: 'right', fire: 'bottom' };

    let recorded = $state<KeyAction>();                         // The button that waits for a key
    let conflict = $state('');                                  // The action that already uses the key
    let held = $state.raw<ReadonlySet<KeyAction>>(new Set());

    // Game pads don't send events
    $effect(() => {
        if (pad === undefined) return;
        const index = pad;
        let frame = 0;
        let last = '';
        const update = () => {
            const current = new Set([...gamepads.read(index), ...gamepads.read(index, true)]);
            const text = [...current].join();
            if (text !== last) [held, last] = [current, text];
            frame = requestAnimationFrame(update);
        };
        update();
        return () => {
            cancelAnimationFrame(frame);
            held = new Set();
        };
    });

    function record(e: KeyboardEvent, nr: number) {
        if (!recorded || e.metaKey || e.ctrlKey) return;
        e.preventDefault();                                     // Escape would close the window, too
        e.stopPropagation();
        if (!set || e.repeat || e.code !== 'Escape' && !isUsable(e)) return;
        conflict = e.code !== 'Escape' && assignKey(set, nr, e) || '';
        if (!conflict) recorded = undefined;
    }

    // The joystick itself always has keys
    const recordedNr = $derived(keyActions.findIndex(({ action }) => action === recorded));
    const removable = $derived(!!set && recordedNr >= stickActions.length && !!preferences.controls[set][recordedNr].code);

    function remove() {
        if (set) removeKey(set, recordedNr);
        select();
    }

    function select(action?: KeyAction) {
        recorded = action;
        conflict = '';
    }

    // Lights up the keys of the keymap. They don't have their usual function meanwhile, except for the keys that operate the window.
    function onkey(e: KeyboardEvent, down: boolean) {
        if (!set || recorded || down && (e.metaKey || e.ctrlKey) || (e.target as Element).closest?.('select, [role=menu]')) return;
        const nr = e.code ? preferences.controls[set].findIndex(({ code }) => code === e.code) : -1;
        if (nr < 0) return;
        if (e.code !== 'Enter' && e.code !== 'Tab') e.preventDefault();
        const next = new Set(held);
        if (down) next.add(keyActions[nr].action); else next.delete(keyActions[nr].action);
        held = next;
    }
</script>

<svelte:window onkeydown={(e) => onkey(e, true)} onkeyup={(e) => onkey(e, false)} onblur={() => { if (set) held = new Set(); }} />

{#snippet button(nr: number)}
    {const { action, name } = $derived(keyActions[nr])}
    {const key = $derived(set ? keyName(preferences.controls[set][nr].code, preferences.controls[set][nr].label) : '')}
    {const label = $derived({ [places[action] ?? 'top']: name })}
    {#if set}
        <RecordButton {...label} name="{name}: {recorded === action ? 'Press a key' : key || 'No key'}" pressed={held.has(action)} listening={recorded === action}
                      onclick={() => select(recorded === action ? undefined : action)} onkeydown={(e) => record(e, nr)}
                      onblur={() => { if (recorded === action) select(); }}>{recorded === action ? '...' : key}</RecordButton>
    {:else}
        <RecordButton {...label} {name} pressed={held.has(action)}>
            {#if symbols[action]}<SuSymbol symbol={symbols[action]} size={18} />{/if}
        </RecordButton>
    {/if}
{/snippet}

<div class="flex flex-col items-center">
    <div class="grid grid-cols-[1fr_auto_1fr] place-items-center gap-1 px-10">
        <div class="col-start-2">{@render button(0)}</div>
        <div class="col-start-1 justify-self-end">{@render button(2)}</div>
        <svg viewBox="0 0 40 40" class="text-secondary size-10 fill-none stroke-current stroke-3" stroke-linejoin="round" aria-hidden="true">
            {#each [0, 90, 180, 270] as angle (angle)}<path d="M16 4h8v7l-4 4l-4-4z" transform="rotate({angle} 20 20)" />{/each}
        </svg>
        <div class="justify-self-start">{@render button(3)}</div>
        <div class="col-start-2">{@render button(1)}</div>
    </div>
    <div class="mt-8 mb-6">{@render button(4)}</div>
    <h4 class="text-small text-secondary mb-5">CD32 pad</h4>
    <div class="mb-3 flex flex-wrap justify-center gap-x-1 gap-y-5">
        {#each keyActions.slice(stickActions.length) as { action }, i (action)}{@render button(stickActions.length + i)}{/each}
    </div>
    <p class="text-small text-tertiary text-center">
        {#if pad !== undefined}Move the stick or press a button to test it.
        {:else if conflict}This key is already used for "{conflict}". Press another one.
        {:else if recorded}Press the new key, or Esc to cancel.
        {:else}Click a button to change its key.{/if}
    </p>
    <!-- Always takes up space, so nothing moves. The recording ends as soon as the button above loses the focus. -->
    <button class="text-small text-accent hover:underline {removable ? '' : 'invisible'}" onmousedown={(e) => e.preventDefault()} onclick={remove}>Remove Key</button>
</div>
