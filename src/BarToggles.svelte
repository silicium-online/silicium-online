<!-- The buttons that show and hide the toolbar and the status bar (see SiChrome.qml), and the one for the full screen mode. They are
     a part of the toolbar. If it is hidden, they float above the content in exactly the same place, so the toolbar can be brought back. -->
<script lang="ts">
    import SuBarGroup from './sulfur/SuBarGroup.svelte';
    import SuBarButton from './sulfur/SuBarButton.svelte';
    import SuBarSpacer from './sulfur/SuBarSpacer.svelte';
    import { layout } from './layout.svelte';
    import { preferences } from './preferences.svelte';

    let { actions, floating = false }: {
        actions: { showToolbar: boolean, toggleStatusBar: () => void, toggleFullscreen: () => void }, floating?: boolean } = $props();

    const compact = $derived(preferences.appearance.controls === 'compact');
    let fullscreen = $state(!!document.fullscreenElement);

    // On a phone, there is no space for all buttons. The View menu offers the same. The button for the toolbar is always the
    // rightmost one there, so it stays in place if the toolbar is hidden. The icon of the sidebar is turned.
    const toolbarButton = { symbol: 'sidebar-simple', text: 'Toolbar', angle: 90, onclick: () => { actions.showToolbar = !actions.showToolbar; } } as const;
    const statusButton = { symbol: 'sidebar-simple', text: 'Status Bar', angle: -90, onclick: () => actions.toggleStatusBar() } as const;
    const fullscreenButton = $derived({ symbol: fullscreen ? 'corners-in' : 'corners-out', text: 'Full Screen', angle: 0, onclick: () => actions.toggleFullscreen() } as const);
    const buttons = $derived([
        ...layout.isPhone ? [] : [toolbarButton, statusButton],
        ...document.fullscreenEnabled ? [fullscreenButton] : [],            // Not available on an iPhone
        ...layout.isPhone ? [toolbarButton] : []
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

<svelte:document onfullscreenchange={() => fullscreen = !!document.fullscreenElement} />

{#snippet group()}
    <SuBarGroup>
        {#each buttons as button (button.text)}
            <div class={button.text === 'Full Screen' && !floating ? 'max-[480px]:hidden' : ''}><SuBarButton {...button} right /></div>
        {/each}
    </SuBarGroup>
{/snippet}

{#if !floating}
    <!-- The narrowest phones need the space for the other buttons -->
    <div class="flex shrink-0 max-[360px]:hidden">
        <SuBarSpacer />
        {@render group()}
    </div>
{:else if !captured}
    <!-- As high as the row that contains the buttons in PageHeader. Small icons have no opaque background of their own. -->
    <div class="absolute top-0 right-0 z-10 flex items-center pr-2 small:h-8 {compact ? 'h-11.5' : 'h-10'}">
        <div role="toolbar" aria-label="Bars" tabindex="-1" onmousedown={(e) => e.preventDefault()}
             class="small:bg-toolbar small:ring-toolbar small:rounded-su small:ring-4 transition-opacity duration-300 hover:opacity-100 has-focus-visible:opacity-100
                    {active ? 'opacity-100' : 'opacity-0'} [@media(hover:none)]:opacity-40">
            {@render group()}
        </div>
    </div>
{/if}
