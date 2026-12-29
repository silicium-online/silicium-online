<!-- A modal dialog with an icon, a title and a text (SuUserDialog) -->
<script lang="ts">
    import SuButton from './SuButton.svelte';

    let { title, text, image, okLabel = 'OK', cancelable = false, onaccept, onclose }: {
        title: string, text: string, image: string, okLabel?: string, cancelable?: boolean,
        onaccept?: () => void, onclose: () => void } = $props();

    let dialog: HTMLDialogElement;
    $effect(() => dialog.showModal());
</script>

<dialog bind:this={dialog} aria-labelledby="dialog-title" {onclose}
        class="bg-surface border-surface-border text-primary m-auto w-105 max-w-[calc(100vw-32px)] rounded-su border p-4 shadow-2xl backdrop:bg-transparent">
    <div class="flex gap-4">
        <img src={image} alt="" class="size-14 shrink-0 object-contain">
        <div class="min-w-0">
            <div id="dialog-title" class="font-bold">{title}</div>
            <div class="mt-2 wrap-break-word whitespace-pre-line">{text}</div>
        </div>
    </div>
    <div class="mt-4 flex justify-end gap-2">
        {#if cancelable}
            <SuButton onclick={() => dialog.close()}>Cancel</SuButton>
        {/if}
        <SuButton accent onclick={() => { dialog.close(); onaccept?.(); }}>{okLabel}</SuButton>
    </div>
</dialog>
