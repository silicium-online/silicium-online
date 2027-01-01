<!-- See SiC64MemoryPanel.qml. The list contains the whole memory, but only the visible rows exist. -->
<script lang="ts">
    import { onMount, untrack } from 'svelte';
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import SiLight from '../../emulator/inspector/SiLight.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiNumberField from '../../emulator/inspector/SiNumberField.svelte';
    import { formatNumber } from '../../emulator/inspector/numbers';
    import { preferences } from '../../preferences.svelte';
    import { useC64 } from '../context';

    const { inspector } = useC64().c64;
    const { memory } = inspector;
    onMount(() => inspector.watch('memory'));

    const rowHeight = 18, charWidth = 7.3;

    // Ordered as in MemType
    const types = [
        { name: 'Unmapped', label: '', color: '#808080' }, { name: 'RAM', label: 'RAM', color: '#99FF99' }, { name: 'Character ROM', label: 'CHAR', color: '#FFFF99' },
        { name: 'Kernal ROM', label: 'KERNAL', color: '#99CCFF' }, { name: 'Basic ROM', label: 'BASIC', color: '#FF9999' }, { name: 'IO', label: 'I/O', color: '#99FFFF' },
        { name: 'Cartridge LO', label: 'CRTLO', color: '#CC99FF' }, { name: 'Cartridge HI', label: 'CRTHI', color: '#FF99FF' }, { name: 'PPort + RAM', label: 'PP', color: '#33AA33' }
    ];
    const sources = ['Visible Banks (CPU)', 'Visible Banks (VIC)', 'RAM', 'ROM', 'IO'].map((text, value) => ({ text, value }));

    let list: HTMLElement;
    let width = $state(0);
    let height = $state(0);

    // A wide list has longer rows. If there is not enough space for the characters, they are omitted.
    const digits = $derived(preferences.inspector.format.startsWith('hex') ? 2 : 3);
    const numbersWidth = $derived((count: number) => Math.ceil(count * (digits + 1) * charWidth));
    const rowWidth = $derived((count: number) => 64 + numbersWidth(count) + count * charWidth + 20);
    const count = $derived(width >= rowWidth(16) ? 16 : 8);
    const hasText = $derived(width >= rowWidth(count));

    const bank = $derived(memory.address >> 12);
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

    // A click on a type shows its first bank
    const legend = [8, 1, 4, 2, 3, 5, 6, 7];
    const goToBank = (nr: number) => inspector.goToMemory(nr << 12);
</script>

<SiPanel name="memory">
    {#snippet controls()}
        <SuComboBox name="Inspect" class="max-w-44 flex-1" items={sources} value={memory.source} onselect={(source) => inspector.inspectMemory(source)} />
        <SiNumberField name="Go to Address" placeholder="Go to..." class="w-18" onselect={(address) => inspector.goToMemory(address)} />
    {/snippet}
    <div class="flex h-full min-h-50 min-w-88 flex-col gap-1.5">
        <div class="flex justify-between">
            {#each ['EXROM', 'GAME', 'CHAREN', 'LORAM', 'HIRAM'] as name, i}<SiLight {name} on={memory.lines[i]} small />{/each}
        </div>
        <div class="flex gap-px">
            {#each memory.banks as type, nr}
                <button aria-label="Bank {nr}: {types[type].name}" title="Bank {nr}: {types[type].name}" aria-current={nr === bank} onclick={() => goToBank(nr)} style:background-color={types[type].color}
                        class="h-5 min-w-0 flex-1 rounded-[3px] border font-mono text-[11px] leading-none text-black {nr === bank ? 'border-accent outline-accent outline-2 -outline-offset-1' : 'border-black/30'}">{nr.toString(16).toUpperCase()}</button>
            {/each}
        </div>
        <div class="text-tiny flex justify-between">
            {#each legend as type}
                <button class="disabled:text-disabled flex items-center gap-1 whitespace-nowrap" disabled={!memory.banks.includes(type)} title={types[type].name} onclick={() => goToBank(memory.banks.indexOf(type))}>
                    <span class="size-2.5 rounded-[3px] border border-black/30" style:background-color={types[type].color}></span>{types[type].label}
                </button>
            {/each}
        </div>
        <div bind:this={list} bind:clientWidth={width} bind:clientHeight={height} {onscroll} role="table" aria-label="Memory"
             class="bg-inset border-inset-border relative min-h-0 flex-1 overflow-y-auto rounded-su border font-mono text-[12px] leading-4.5">
            <div style:height="{0x10000 / count * rowHeight}px"></div>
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
