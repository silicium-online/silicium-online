<!-- Shows the line of HTML that embeds a machine in another web page -->
<script lang="ts">
    import { addressOf } from '../emulator/core';
    import SuButton from '../sulfur/SuButton.svelte';
    import { originalRoms } from './details';
    import { actions } from './HubActions.svelte';
    import type { Machine } from './library.svelte';

    let { machine, onclose }: { machine: Machine, onclose: () => void } = $props();

    let dialog: HTMLDialogElement;
    let line = $state<HTMLTextAreaElement>();
    let text = $state('');                      // The address entered by the user
    let copied = $state(false);
    let roms = $state.raw<string[]>([]);        // The ROMs that may not be free

    $effect(() => dialog.showModal());

    $effect(() => {
        roms = [];
        if (!machine.isShowcase) originalRoms(machine).then((result) => roms = result, (e) => console.warn(e));
    });

    $effect(() => {
        if (!copied) return;
        const timer = setTimeout(() => copied = false, 2000);
        return () => clearTimeout(timer);
    });

    // Machines of the user are loaded from a server of their own
    const address = $derived.by(() => {
        if (machine.isShowcase) return encodeURIComponent(machine.id);
        const url = text.trim();
        return /^https?:\/\//i.test(url) && URL.canParse(url) ? new URL(url).href : '';
    });
    const player = $derived(address && `${addressOf('player/')}#${address}`);

    const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
    const html = $derived(player && `<iframe src="${escape(player)}" title="${escape(machine.manifest.name)}" width="720" height="540" style="border: 0" loading="lazy" allow="autoplay; fullscreen; gamepad"></iframe>`);

    async function copy() {
        try {
            await navigator.clipboard.writeText(html);
            copied = true;
        } catch {
            line?.select();                     // The user can copy it with the keyboard
        }
    }
</script>

<dialog bind:this={dialog} aria-labelledby="embed-title" oncancel={(e) => { e.preventDefault(); onclose(); }}
        class="bg-surface border-surface-border text-primary m-auto max-h-[calc(100dvh-32px)] w-130 max-w-[calc(100vw-32px)] overflow-y-auto rounded-su border p-4 leading-normal shadow-2xl backdrop:bg-transparent">
    <div id="embed-title" class="text-large truncate font-bold">Embed {machine.manifest.name}</div>
    {#if !machine.isShowcase}
        <p class="mt-3">1. Save the machine as a file. It contains everything except the snapshots.</p>
        <div class="mt-2 flex"><SuButton onclick={() => actions.exportForPlayer(machine)}>Save File...</SuButton></div>
        {#if roms.length > 0}
            <p class="mt-2">The file will contain these ROMs: {roms.join(', ')}. Only publish it if you are allowed to distribute them.</p>
        {/if}
        <p class="mt-4">2. Upload the file to your website and enter its address. Everybody can download it from there.</p>
        <input type="url" aria-label="Address of the file" placeholder="https://example.com/game.rvm.zip" autocomplete="off" spellcheck="false" bind:value={text}
               class="bg-inset border-inset-border focus-visible:outline-accent mt-2 h-6 w-full rounded-su border px-2 select-text focus-visible:outline-2">
        <p class="mt-4">3. Paste this line into your web page:</p>
    {:else}
        <p class="mt-3">Paste this line into your web page:</p>
    {/if}
    <textarea bind:this={line} readonly rows="5" aria-label="HTML" value={html} placeholder="Enter the address of the file first." onfocus={(e) => e.currentTarget.select()}
              class="bg-inset border-inset-border focus-visible:outline-accent mt-2 block w-full resize-none rounded-su border p-2 font-mono break-all select-text focus-visible:outline-2"></textarea>
    <div class="mt-4 flex gap-2">
        <SuButton enabled={!!player} onclick={() => window.open(player, '_blank', 'noopener')}>Try It</SuButton>
        <span class="flex-1"></span>
        <SuButton onclick={onclose}>Close</SuButton>
        <SuButton accent={!!html} enabled={!!html} onclick={copy}><span class="w-12 text-center">{copied ? 'Copied' : 'Copy'}</span></SuButton>
    </div>
</dialog>
