<!-- A key or button with labels around it (see RecordButton.qml). It lights up while it is pressed. With 'onclick', the user can record a key. -->
<script lang="ts">
    import type { Snippet } from 'svelte';

    let { name, top = '', bottom = '', left = '', right = '', pressed = false, listening = false, onclick, onkeydown, onblur, children }: {
        name: string, top?: string, bottom?: string, left?: string, right?: string, pressed?: boolean, listening?: boolean,
        onclick?: () => void, onkeydown?: (e: KeyboardEvent) => void, onblur?: () => void, children?: Snippet } = $props();

    const style = $derived(`su-bezel text-small relative flex h-10 min-w-10 max-w-20 items-center justify-center px-1 text-center leading-tight
        ${listening ? 'su-fill-accent text-accent-text' : 'su-fill'}`);
</script>

{#snippet content()}
    {@render children?.()}
    {#if pressed}<span class="bg-accent/50 absolute inset-0 rounded-[3px]"></span>{/if}
{/snippet}

<div class="text-tiny text-secondary relative w-max">
    {#if top}<span class="absolute inset-x-0 bottom-full mb-0.5 text-center whitespace-nowrap">{top}</span>{/if}
    {#if left}<span class="absolute top-1/2 right-full mr-1.5 -translate-y-1/2 whitespace-nowrap">{left}</span>{/if}
    {#if onclick}
        <button aria-label={name} aria-pressed={listening} class="{style} text-primary focus-visible:outline-accent focus-visible:outline-2" {onkeydown} {onblur}
                onclick={(e) => { e.currentTarget.focus(); onclick(); }}>{@render content()}</button>
    {:else}
        <div role="img" aria-label="{name}{pressed ? ', pressed' : ''}" class="{style} text-primary">{@render content()}</div>
    {/if}
    {#if right}<span class="absolute top-1/2 left-full ml-1.5 -translate-y-1/2 whitespace-nowrap">{right}</span>{/if}
    {#if bottom}<span class="absolute inset-x-0 top-full mt-0.5 text-center whitespace-nowrap">{bottom}</span>{/if}
</div>
