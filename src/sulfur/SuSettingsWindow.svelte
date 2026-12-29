<!-- A window with a list of pages on the left side (see SiAmConfigWindow.qml and PreferencesWindow.qml) -->
<script lang="ts" module>
    import type { Component } from 'svelte';
    import type { Icon } from './icons';

    export type Page = { name: string, icon: Icon, view: Component };
</script>

<script lang="ts">
    import SuSymbol from './SuSymbol.svelte';

    let { title, pages, current = $bindable(0), note = '', onclose }: {
        title: string, pages: Page[], current?: number, note?: string, onclose: () => void } = $props();

    const View = $derived(pages[current].view);

    let dialog: HTMLDialogElement;
    $effect(() => dialog.showModal());

    // Files are chosen in dialogs of the browser, which send the same event
    function oncancel(e: Event) {
        if (e.target !== dialog) return;
        e.preventDefault();
        onclose();
    }
</script>

<dialog bind:this={dialog} aria-label={title} {oncancel}
        class="bg-background border-surface-border text-primary m-auto h-120 max-h-[calc(100dvh-16px)] w-215 max-w-[calc(100vw-16px)]
               flex-col overflow-hidden rounded-lg border shadow-2xl backdrop:bg-transparent open:flex">
    <header class="bg-toolbar border-toolbar-border relative flex h-7.5 shrink-0 items-center justify-center border-b font-bold">
        {title}
        <button aria-label="Close" class="text-secondary hover:text-primary absolute right-1.5 flex" onclick={onclose}><SuSymbol symbol="x-circle" size={22} /></button>
    </header>
    <div class="flex min-h-0 flex-1">
        <nav class="bg-surface m-2 mr-0 flex w-45 shrink-0 flex-col rounded-su p-2 max-sm:w-12">
            {#each pages as page, i}
                <button aria-current={current === i ? 'page' : undefined} aria-label={page.name} onclick={() => current = i}
                        class="flex h-8 shrink-0 items-center gap-2 rounded-su px-1.5 text-left {current === i ? 'bg-accent text-accent-text' : ''}">
                    <span class={current === i ? '' : 'text-accent'}><SuSymbol symbol={page.icon} size={22} /></span>
                    <span class="max-sm:hidden">{page.name}</span>
                </button>
            {/each}
            {#if note}<p class="text-small text-tertiary mt-auto px-1.5 max-sm:hidden">{note}</p>{/if}
        </nav>
        <div class="min-w-0 flex-1"><View /></div>
    </div>
</dialog>
