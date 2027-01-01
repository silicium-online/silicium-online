<!-- See Si2600MemoryPanel.qml. The list contains everything the CPU can access, but only the visible rows exist. -->
<script lang="ts">
    import { onMount, untrack } from 'svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiNumberField from '../../emulator/inspector/SiNumberField.svelte';
    import { formatNumber } from '../../emulator/inspector/numbers';
    import { preferences } from '../../preferences.svelte';
    import { useAtari } from '../context';
    import { memorySize } from '../inspector.svelte';

    const { inspector } = useAtari().atari;
    const { memory } = inspector;
    onMount(() => inspector.watch('memory'));

    const rowHeight = 18, charWidth = 7.3;

    // Ordered as in MemType
    const types = [
        { name: 'Unmapped', color: '#808080' }, { name: 'TIA', color: '#FF9999' }, { name: 'PIA', color: '#99FFFF' }, { name: 'RAM', color: '#99FF99' }, { name: 'Cartridge', color: '#CC99FF' }
    ];

    // The memory map consists of 16 sections with four blocks each
    const sectionSize = 0x200, blockSize = 0x80;
    const sections = $derived(Array.from({ length: 16 }, (_, nr) => {
        const blocks = memory.blocks.slice(4 * nr, 4 * nr + 4).map((type) => types[type]);
        const stops = blocks.map(({ color }, i) => `${color} ${25 * i}% ${25 * i + 25}%`);
        return { label: `${formatNumber(nr * sectionSize, 4)}: ${[...new Set(blocks.map(({ name }) => name))].join(', ')}`, background: `linear-gradient(90deg, ${stops.join()})` };
    }));

    let list: HTMLElement;
    let width = $state(0);
    let height = $state(0);

    // A wide list has longer rows. If there is not enough space for the characters, they are omitted.
    const digits = $derived(preferences.inspector.format.startsWith('hex') ? 2 : 3);
    const numbersWidth = $derived((count: number) => Math.ceil(count * (digits + 1) * charWidth));
    const rowWidth = $derived((count: number) => 64 + numbersWidth(count) + count * charWidth + 20);
    const count = $derived(width >= rowWidth(16) ? 16 : 8);
    const hasText = $derived(width >= rowWidth(count));

    const section = $derived(Math.floor(memory.address / sectionSize));
    const offset = $derived(Math.floor(memory.address / count));

    // Shows the same address if the rows get longer or shorter, or if another place was chosen
    $effect(() => {
        void [memory.jumps, height];
        list.scrollTop = Math.floor(untrack(() => memory.address) / count) * rowHeight;
        untrack(onscroll);                          // The end of the memory can't be at the top
    });
    $effect(() => {
        const size = [count, Math.ceil(height / rowHeight) + 1] as const;
        untrack(() => inspector.resizeMemory(...size));
    });

    function onscroll() {
        const row = Math.floor(list.scrollTop / rowHeight + 0.01);
        if (row !== offset) inspector.scrollMemory(row * count);
    }
</script>

<SiPanel name="memory">
    {#snippet controls()}
        <span class="text-small mr-auto whitespace-nowrap">Cartridge bank: <output aria-label="Cartridge bank">{memory.bank}</output></span>
        <SiNumberField name="Go to Address" placeholder="Go to..." class="w-18" onselect={(address) => inspector.goToMemory(address)} />
    {/snippet}
    <div class="flex h-full min-h-50 min-w-88 flex-col gap-1.5">
        <div class="flex gap-px">
            {#each sections as { label, background }, nr}
                <button aria-label={label} title={label} aria-current={nr === section} onclick={() => inspector.goToMemory(nr * sectionSize)} style:background
                        class="h-5 min-w-0 flex-1 rounded-[3px] border font-mono text-[11px] leading-none text-black {nr === section ? 'border-accent outline-accent outline-2 -outline-offset-1' : 'border-black/30'}">{nr.toString(16).toUpperCase()}</button>
            {/each}
        </div>
        <div class="text-tiny flex gap-4">
            <!-- A click on a type shows its first block -->
            {#each [1, 3, 2, 4] as type}
                <button class="disabled:text-disabled flex items-center gap-1 whitespace-nowrap" disabled={!memory.blocks.includes(type)} onclick={() => inspector.goToMemory(memory.blocks.indexOf(type) * blockSize)}>
                    <span class="size-2.5 rounded-[3px] border border-black/30" style:background-color={types[type].color}></span>{types[type].name}
                </button>
            {/each}
        </div>
        <div bind:this={list} bind:clientWidth={width} bind:clientHeight={height} {onscroll} role="table" aria-label="Memory"
             class="bg-inset border-inset-border relative min-h-0 flex-1 overflow-y-auto rounded-su border font-mono text-[12px] leading-4.5">
            <div style:height="{memorySize / count * rowHeight}px"></div>
            {#each memory.rows as { address, numbers, text } (address)}
                {const row = $derived(address / count)}
                <div role="row" class="absolute inset-x-0 flex px-1.5 whitespace-pre {row % 2 ? 'bg-primary/4' : ''}" style:top="{row * rowHeight}px">
                    <span role="cell" class="w-13 shrink-0">{formatNumber(address, 4)}</span>
                    <span role="cell" class="shrink-0" style:width="{numbersWidth(count)}px">{numbers}</span>
                    {#if hasText}<span role="cell" class="text-tertiary">{text}</span>{/if}
                </div>
            {/each}
        </div>
    </div>
</SiPanel>
