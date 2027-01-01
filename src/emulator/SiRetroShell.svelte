<!-- The console, which covers the screen of the emulator and the inspector (see SiAmRetroShell.qml) -->
<script lang="ts">
    import { onMount, tick } from 'svelte';
    import { fade } from 'svelte/transition';
    import { printable, type RetroShell, type shellKeys } from './retro-shell.svelte';

    // While a dialog is open, the keys belong to the dialog
    let { shell, enabled }: { shell: RetroShell, enabled: boolean } = $props();

    type Key = keyof typeof shellKeys;
    const special: Record<string, Key> = {
        ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Home: 'home', End: 'end',
        Backspace: 'backspace', Delete: 'delete', Enter: 'return', Tab: 'tab'
    };
    const withControl: Record<string, Key> = { a: 'home', e: 'end', k: 'cut' };

    let view: HTMLElement;
    let input: HTMLTextAreaElement;
    let sent = '';                      // The part of the input field the console already knows
    let covered = $state(0);            // The height of the on-screen keyboard of a phone or tablet

    const focus = () => input.focus({ preventScroll: true });

    onMount(() => {
        focus();
        const viewport = window.visualViewport;
        const measure = () => covered = viewport ? Math.max(0, view.getBoundingClientRect().bottom - viewport.offsetTop - viewport.height) : 0;
        viewport?.addEventListener('resize', measure);
        return () => viewport?.removeEventListener('resize', measure);
    });

    // Always show the input line
    $effect(() => {
        void [shell.text, covered];
        void tick().then(() => { if (view) view.scrollTop = view.scrollHeight; });
    });

    const isOther = (e: Event) => !enabled || !!(e.target as Element).closest?.('aside, dialog, [data-inspector]');

    // Special keys are handled here. All other keys end up in the input field, which supports all keyboard layouts and
    // the on-screen keyboards of phones.
    function onkeydown(e: KeyboardEvent) {

        if (isOther(e) || e.isComposing || e.metaKey) return;
        if (e.key === 'Escape') shell.close();
        else if (e.key === 'PageUp' || e.key === 'PageDown') view.scrollBy(0, (e.key === 'PageUp' ? -0.9 : 0.9) * view.clientHeight);
        else {
            // Windows reports AltGr as Control + Alt
            const control = e.ctrlKey && !e.altKey;
            const key = (control ? withControl : special)[e.key];
            if (!key) {
                if (!control) focus();
                return;
            }
            shell.press(key, e.shiftKey);
        }
        e.preventDefault();
    }

    // Phones change words the user has already typed, so only the difference is sent
    function oninput(e: Event) {
        const text = printable(input.value);
        let same = 0;
        while (same < sent.length && sent[same] === text[same]) same++;
        for (let i = same; i < sent.length; i++) shell.press('backspace');
        shell.type(text.slice(same));
        sent = text;
        if (!(e as InputEvent).isComposing) clear();
    }

    function clear() { input.value = sent = ''; }

    // Some phones don't report the backspace key
    function onbeforeinput(e: InputEvent) {
        if (e.inputType === 'deleteContentBackward' && !input.value) shell.press('backspace');
    }

    function onpaste(e: ClipboardEvent) {
        if (isOther(e)) return;
        shell.type(e.clipboardData?.getData('text') ?? '');
        e.preventDefault();
    }

    // Don't interfere if the user selects text
    function onclick() { if (document.getSelection()?.isCollapsed !== false) focus(); }
</script>

<svelte:window {onkeydown} {onpaste} />

<div class="absolute inset-0 bg-black/85" transition:fade={{ duration: 200 }}>
    <!-- Safari enlarges the page if the font of an input field is smaller than 16 pixels -->
    <textarea bind:this={input} class="pointer-events-none absolute top-0 left-0 size-px resize-none text-[16px] opacity-0" aria-label="RetroShell"
              autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false"
              {oninput} {onbeforeinput} oncompositionend={clear}></textarea>
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events -->
    <pre bind:this={view} {onclick} style:padding-bottom="{covered + 10}px"
         class="absolute inset-0 cursor-text overflow-y-auto overscroll-contain p-2.5 font-mono text-[14px] leading-[1.3] font-semibold wrap-anywhere whitespace-pre-wrap text-[lightsteelblue] select-text max-sm:text-[11px]">{shell.text.slice(0, shell.cursor)}<span class="rounded-[1px] bg-white/50">{shell.text[shell.cursor] ?? ' '}</span>{shell.text.slice(shell.cursor + 1)}</pre>
</div>
