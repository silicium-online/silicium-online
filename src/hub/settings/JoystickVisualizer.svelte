<!-- Shows the state of a keymap or a game pad. The keys of a keymap can be changed (see JoystickVisualizer.qml). -->
<script lang="ts">
    import SuSymbol from '../../sulfur/SuSymbol.svelte';
    import RecordButton from './RecordButton.svelte';
    import { preferences, type KeySet, type StickAction } from '../../preferences.svelte';
    import { gamepads } from '../../emulator/gamepads.svelte';
    import { assignKey, isUsable, keyName, stickActions } from '../../emulator/key-sets.svelte';

    // Either a keymap or the number of a game pad
    let { set, pad }: { set?: KeySet, pad?: number } = $props();

    const symbols = { up: 'arrow-up', down: 'arrow-down', left: 'arrow-left', right: 'arrow-right' } as const;
    const places = { up: 'top', down: 'bottom', left: 'left', right: 'right', fire: 'bottom' } as const;

    let recorded = $state<StickAction>();                       // The button that waits for a key
    let held = $state.raw<ReadonlySet<StickAction>>(new Set());

    // Game pads don't send events
    $effect(() => {
        if (pad === undefined) return;
        const index = pad;
        let frame = 0;
        let last = '';
        const update = () => {
            const current = gamepads.read(index);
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
        if (e.code !== 'Escape') assignKey(set, nr, e);
        recorded = undefined;
    }

    // Lights up the keys of the keymap. They don't have their usual function meanwhile, except for the keys that operate the window.
    function onkey(e: KeyboardEvent, down: boolean) {
        if (!set || recorded || down && (e.metaKey || e.ctrlKey) || (e.target as Element).closest?.('select, [role=menu]')) return;
        const nr = preferences.controls[set].findIndex(({ code }) => code === e.code);
        if (nr < 0) return;
        if (e.code !== 'Enter' && e.code !== 'Tab') e.preventDefault();
        const next = new Set(held);
        if (down) next.add(stickActions[nr].action); else next.delete(stickActions[nr].action);
        held = next;
    }
</script>

<svelte:window onkeydown={(e) => onkey(e, true)} onkeyup={(e) => onkey(e, false)} onblur={() => { if (set) held = new Set(); }} />

{#snippet button(nr: number)}
    {const { action, name } = $derived(stickActions[nr])}
    {const key = $derived(set ? keyName(preferences.controls[set][nr].code, preferences.controls[set][nr].label) : '')}
    {const label = $derived({ [places[action]]: name })}
    {#if set}
        <RecordButton {...label} name="{name}: {recorded === action ? 'Press a key' : key}" pressed={held.has(action)} listening={recorded === action}
                      onclick={() => recorded = recorded === action ? undefined : action} onkeydown={(e) => record(e, nr)}
                      onblur={() => { if (recorded === action) recorded = undefined; }}>{recorded === action ? '...' : key}</RecordButton>
    {:else}
        <RecordButton {...label} {name} pressed={held.has(action)}>
            {#if action !== 'fire'}<SuSymbol symbol={symbols[action]} size={18} />{/if}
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
    <div class="mt-10 mb-5">{@render button(4)}</div>
    <p class="text-small text-tertiary text-center">
        {pad !== undefined ? 'Move the stick or press a button to test it.' : recorded ? 'Press the new key, or Esc to cancel.' : 'Click a button to change its key.'}
    </p>
</div>
