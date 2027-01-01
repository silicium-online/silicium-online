<!-- Shows the color of a register. A click opens a menu with all colors of the TIA. -->
<script lang="ts">
    import { useAtari } from '../context';

    let { name, color, onselect }: { name: string, color: number, onselect: (color: number) => void } = $props();

    const { inspector } = useAtari().atari;
    const id = $props.id();
    let well: HTMLElement;
    let menu: HTMLElement;
    let position = $state({ left: 0, top: 0 });

    // The size is known as soon as the menu is visible. It must not leave the window.
    function ontoggle(e: ToggleEvent) {
        if (e.newState !== 'open') return;
        const { left, bottom } = well.getBoundingClientRect(), { offsetWidth, offsetHeight } = menu;
        position = { left: Math.max(8, Math.min(left, innerWidth - offsetWidth - 8)), top: Math.max(8, Math.min(bottom + 2, innerHeight - offsetHeight - 8)) };
    }

    function choose(nr: number) {
        menu.hidePopover();
        onselect(nr);
    }
</script>

<button bind:this={well} popovertarget={id} aria-label="Color of {name}" title="Pick a color and protect {name}" style:background-color={inspector.palette[color]}
        class="border-inset-border h-4.75 w-8 shrink-0 rounded-[3px] border"></button>
<div bind:this={menu} {id} popover="auto" role="dialog" aria-label="Colors of {name}" {ontoggle} style:left="{position.left}px" style:top="{position.top}px"
     class="bg-background border-toolbar-border text-primary fixed m-0 rounded-su border p-1.5 shadow-lg">
    <div class="grid grid-cols-8">
        {#each inspector.palette as value, nr}
            <button aria-label="Color {nr}" title="Color {nr}" aria-current={nr === color} style:background-color={value} onclick={() => choose(nr)}
                    class="h-3.5 w-6 {nr === color ? 'outline-accent relative outline-2' : ''}"></button>
        {/each}
    </div>
</div>
