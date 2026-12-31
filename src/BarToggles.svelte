<!-- Two buttons that show and hide the toolbar and the status bar (see SiChrome.qml). They are a part of the toolbar. If it is
     hidden, they float above the content in the same place, so the toolbar can be brought back. -->
<script lang="ts">
    import SuBarGroup from './sulfur/SuBarGroup.svelte';
    import SuBarButton from './sulfur/SuBarButton.svelte';
    import SuBarDivider from './sulfur/SuBarDivider.svelte';
    import SuSymbol from './sulfur/SuSymbol.svelte';
    import { layout } from './layout.svelte';

    let { actions, floating = false }: {
        actions: { showToolbar: boolean, toggleStatusBar: () => void }, floating?: boolean } = $props();

    // On a phone, there is no space for the second button. The View menu offers the same. The icon of the sidebar is turned.
    const buttons = $derived([
        { text: 'Toolbar', angle: 90, onclick: () => { actions.showToolbar = !actions.showToolbar; } },
        ...layout.isPhone ? [] : [{ text: 'Status Bar', angle: -90, onclick: () => actions.toggleStatusBar() }]
    ]);

    // The floating buttons disappear if the mouse isn't moved. On a touch screen, they are always visible, but faint.
    let active = $state(true);
    let captured = $state(false);
    let timer: ReturnType<typeof setTimeout> | undefined;

    function wake() {
        active = true;
        clearTimeout(timer);
        timer = setTimeout(() => active = false, 2000);
    }

    $effect(() => {
        if (!floating) return;
        const update = () => captured = !!document.pointerLockElement;
        update();
        wake();
        document.addEventListener('pointerlockchange', update);
        return () => {
            clearTimeout(timer);
            document.removeEventListener('pointerlockchange', update);
        };
    });
</script>

<svelte:window onpointermove={() => { if (floating && !captured) wake(); }} />

{#if !floating}
    <!-- The narrowest phones need the space for the other buttons -->
    <div class="flex shrink-0 max-[360px]:hidden">
        <SuBarDivider />
        <SuBarGroup>
            {#each buttons as { text, angle, onclick }}<SuBarButton symbol="sidebar-simple" {angle} {text} right {onclick} />{/each}
        </SuBarGroup>
    </div>
{:else if !captured}
    <!-- As high as the toolbar -->
    <div class="absolute top-0 right-0 z-10 small:h-8 flex h-11.25 items-center pr-2">
        <div role="toolbar" aria-label="Bars" tabindex="-1" onmousedown={(e) => e.preventDefault()}
             class="flex rounded-su bg-black/50 text-white transition-opacity duration-300 hover:opacity-100 has-focus-visible:opacity-100
                    {active ? 'opacity-100' : 'opacity-0'} [@media(hover:none)]:opacity-40">
            {#each buttons as { text, angle, onclick }}
                <button aria-label={text} title={text} class="flex h-6 w-7.75 items-center justify-center rounded-su hover:bg-white/25" {onclick}>
                    <SuSymbol symbol="sidebar-simple" {angle} />
                </button>
            {/each}
        </div>
    </div>
{/if}
