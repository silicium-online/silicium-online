<!-- A modal dialog with an icon, a title and a text (SuUserDialog) -->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import SuButton from './SuButton.svelte';

    // 'otherLabel' adds a third button
    let { title, text, image, okLabel = 'OK', otherLabel, cancelable = false, onaccept, onother, onclose, children }: {
        title: string, text: string, image: string, okLabel?: string, otherLabel?: string, cancelable?: boolean,
        onaccept?: () => void, onother?: () => void, onclose: () => void,
        children?: Snippet                      // Is shown below the text
    } = $props();

    let dialog: HTMLDialogElement;
    $effect(() => dialog.showModal());

    // The owner removes the dialog in 'onclose'. The 'close' event of the browser is not used,
    // because it may arrive so late that it would remove the next dialog, too.
    function finish(action?: () => void) {
        onclose();
        action?.();
    }
</script>

<dialog bind:this={dialog} aria-labelledby="dialog-title" oncancel={(e) => { e.preventDefault(); finish(); }}
        class="bg-surface border-surface-border text-primary m-auto w-105 max-w-[calc(100vw-32px)] rounded-su border p-4 shadow-2xl backdrop:bg-transparent">
    <div class="flex gap-4">
        <img src={image} alt="" class="size-14 shrink-0 object-contain">
        <div class="min-w-0">
            <div id="dialog-title" class="font-bold">{title}</div>
            <div class="mt-2 wrap-break-word whitespace-pre-line">{text}</div>
            {@render children?.()}
        </div>
    </div>
    <div class="mt-4 flex justify-end gap-2">
        {#if otherLabel}
            <SuButton onclick={() => finish(onother)}>{otherLabel}</SuButton>
            <span class="flex-1"></span>
        {/if}
        {#if cancelable}
            <SuButton onclick={() => finish()}>Cancel</SuButton>
        {/if}
        <SuButton accent onclick={() => finish(onaccept)}>{okLabel}</SuButton>
    </div>
</dialog>
