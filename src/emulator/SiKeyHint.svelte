<!-- Shows the keys of the keymap that has been selected. It floats above the screen and goes away by itself (see SiHintBanner.qml). -->
<script lang="ts">
    import { fade } from 'svelte/transition';
    import { preferences } from '../preferences.svelte';
    import { keyHint } from './key-hint.svelte';
    import { keyActions, keyName, stickActions } from './key-sets.svelte';

    let { title }: { title?: string } = $props();

    const hint = $derived(keyHint.current);

    // The keys that steer form a group. Buttons without a key are left out.
    const groups = $derived.by(() => {
        if (!hint) return [];
        const keys = keyActions.map(({ action, name }, i) => ({ action, name, ...preferences.controls[hint.set][i] }))
            .filter(({ action, code }) => code && hint.actions.includes(action))
            .map(({ action, name, code, label }) => ({ action, name, key: keyName(code, label) }));
        const isDirection = ({ action }: typeof keys[number]) => stickActions.slice(0, 4).some((item) => item.action === action);
        const directions = keys.filter(isDirection);
        return [
            { name: directions.length > 2 ? 'Move' : 'Turn', keys: directions },
            ...keys.filter((key) => !isDirection(key)).map((key) => ({ name: key.name, keys: [key] }))
        ];
    });
</script>

<!-- Browsers only read out changes of an element that already exists -->
<div role="status" class="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-4">
    {#if hint}
        <div class="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 rounded-[26px] border border-white/30 bg-black/70 px-6 py-3 text-white" transition:fade={{ duration: 500 }}>
            <span class="text-large font-bold">{title ?? `Keymap ${hint.set === 'keys' ? 1 : 2}`}</span>
            {#each groups as { name, keys } (name)}
                <span class="flex items-center gap-1.5">
                    <span class="text-white/80">{name}</span>
                    {#each keys as { action, name, key } (action)}
                        <span class="su-bezel su-fill text-primary text-small flex h-6.5 min-w-6.5 items-center justify-center px-1.5 whitespace-nowrap">{#if keys.length > 1}<span class="sr-only">{name}: </span>{/if}{key}</span>
                    {/each}
                </span>
            {/each}
        </div>
    {/if}
</div>
