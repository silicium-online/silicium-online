<!-- See SiAmMemoryPanel.qml. The list contains the megabyte around the selected bank, but only the visible rows exist. -->
<script lang="ts">
    import { onMount, untrack } from 'svelte';
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiNumberField from '../../emulator/inspector/SiNumberField.svelte';
    import { digitCount, formatNumber } from '../../emulator/inspector/numbers';
    import { sectionSize } from '../inspector.svelte';
    import { useAmiga } from '../context';

    const { inspector } = useAmiga().amiga;
    const { memory } = inspector;
    onMount(() => inspector.watch('memory'));

    const rowHeight = 18, charWidth = 7.3;

    // The numbers are the ones of MemSrc. The size is an index into 'memory.sizes'.
    const groups: { name: string, label: string, color: string, types: number[], size?: number }[] = [
        { name: 'Chip Ram', label: 'Chip', color: '#80FF00', types: [1, 2], size: 0 },
        { name: 'Slow Ram', label: 'Slow', color: '#66CC00', types: [3, 4], size: 1 },
        { name: 'Fast Ram', label: 'Fast', color: '#4C9900', types: [5, 17], size: 2 },
        { name: 'Rom', label: 'Rom', color: '#FF0000', types: [13, 14], size: 3 },
        { name: 'Wom', label: 'Wom', color: '#CC0000', types: [15], size: 4 },
        { name: 'Rom Extension', label: 'Ext', color: '#990000', types: [16], size: 5 },
        { name: 'CIA', label: 'CIA', color: '#66B2FF', types: [6, 7] },
        { name: 'Real-Time Clock', label: 'RTC', color: '#B266FF', types: [8] },
        { name: 'Chipset', label: 'Chipset', color: '#FFFF66', types: [9, 10, 20, 21, 22, 23, 24] },
        { name: 'Zorro', label: 'Zorro', color: '#FF66B2', types: [11, 12, 18, 19] }
    ];
    const unmapped = { name: 'Unmapped', color: '#808080' };
    const groupOf = (type: number) => groups.find(({ types }) => types.includes(type)) ?? unmapped;
    const sources = ['Visible Banks (CPU)', 'Visible Banks (Agnus)'].map((text, value) => ({ text, value }));

    // Neighboring banks of the same kind form a block
    const blocks = $derived.by(() => {
        const result: { name: string, color: string, first: number, count: number }[] = [];
        memory.banks.forEach((type, first) => {
            const { name, color } = groupOf(type), last = result.at(-1);
            if (last?.name === name) last.count++; else result.push({ name, color, first, count: 1 });
        });
        return result;
    });

    let list: HTMLElement;
    let strip: HTMLElement;
    let width = $state(0);
    let height = $state(0);

    // A wide list has longer rows. If there is not enough space for the characters, they are omitted.
    const addressWidth = $derived(Math.ceil(digitCount(6) * charWidth) + 8);
    const numbersWidth = $derived((count: number) => Math.ceil(count * (digitCount(2) + 1) * charWidth));
    const rowWidth = $derived((count: number) => addressWidth + numbersWidth(count) + count * charWidth + 20);
    const count = $derived(width >= rowWidth(16) ? 16 : 8);
    const hasText = $derived(width >= rowWidth(count));

    const section = $derived(memory.address - memory.address % sectionSize);
    const offset = $derived(Math.floor((memory.address - section) / count));

    // Shows the same address if the rows get longer or shorter, or if another place was chosen
    $effect(() => {
        void [memory.jumps, height];
        list.scrollTop = Math.floor(untrack(() => memory.address - section) / count) * rowHeight;
        untrack(onscroll);                          // The end of the section can't be at the top
    });
    $effect(() => {
        const size = [count, Math.ceil(height / rowHeight) + 1] as const;
        untrack(() => inspector.resizeMemory(...size));
    });

    function onscroll() {
        const row = Math.floor(list.scrollTop / rowHeight + 0.01);
        if (row !== offset) inspector.scrollMemory(section + row * count);
    }

    const hex = (bank: number) => bank.toString(16).toUpperCase().padStart(2, '0');
    const goToBank = (nr: number) => inspector.goToMemory(Math.max(0, Math.min(255, nr)) << 16);

    // The user clicks into the strip, or moves the pointer while holding the button
    function onpointer(e: PointerEvent) {
        if (!(e.buttons & 1)) return;
        const { left, width } = strip.getBoundingClientRect();
        if (e.type === 'pointerdown') strip.setPointerCapture(e.pointerId);
        goToBank(Math.floor((e.clientX - left) / width * 256));
    }

    function onkeydown(e: KeyboardEvent) {
        const step = { ArrowLeft: -1, ArrowRight: 1, PageUp: -16, PageDown: 16 }[e.key];
        if (!step) return;
        goToBank((memory.address >> 16) + step);
        e.preventDefault();
    }

    const bank = $derived(memory.address >> 16);
</script>

<SiPanel name="memory">
    {#snippet controls()}
        <SuComboBox name="Inspect" class="max-w-44 flex-1" items={sources} value={memory.source} onselect={(source) => inspector.inspectMemory(source)} />
        <SiNumberField name="Go to Address" placeholder="Go to..." digits={6} class="w-18" onselect={(address) => inspector.goToMemory(address)} />
    {/snippet}
    <div class="flex h-full min-h-50 min-w-88 flex-col gap-1.5">
        <div bind:this={strip} role="slider" aria-label="Bank" aria-valuemin={0} aria-valuemax={255} aria-valuenow={bank} aria-valuetext="{hex(bank)}: {groupOf(memory.banks[bank]).name}" tabindex="0"
             onpointerdown={onpointer} onpointermove={onpointer} {onkeydown} class="focus-visible:outline-accent relative flex h-5 shrink-0 cursor-pointer touch-none rounded-[3px] border border-black/30 outline-offset-1 focus-visible:outline-2">
            {#each blocks as { name, color, first, count }}
                <div title="{name} ({hex(first)}{count > 1 ? ` - ${hex(first + count - 1)}` : ''})" style:width="{count / 2.56}%" style:background-color={color}></div>
            {/each}
            <div class="border-accent pointer-events-none absolute -inset-y-0.75 w-1.5 -translate-x-1/2 rounded-full border-2 bg-white" style:left="{(memory.address / 0x1000000) * 100}%"></div>
        </div>
        <div class="text-tiny flex justify-between">
            {#each groups as { name, label, color, types, size }}
                {const first = $derived(memory.banks.findIndex((type) => types.includes(type)))}
                <button class="disabled:text-disabled flex items-center gap-0.75 whitespace-nowrap" disabled={first < 0} title={size === undefined ? name : `${name} (${memory.sizes[size]} KB)`} onclick={() => goToBank(first)}>
                    <span class="size-2.5 rounded-[3px] border border-black/30" style:background-color={color}></span>{label}
                </button>
            {/each}
        </div>
        <div bind:this={list} bind:clientWidth={width} bind:clientHeight={height} {onscroll} role="table" aria-label="Memory"
             class="bg-inset border-inset-border relative min-h-0 flex-1 overflow-y-auto rounded-su border font-mono text-[12px] leading-4.5">
            <div style:height="{sectionSize / count * rowHeight}px"></div>
            {#each memory.rows as { address, numbers, text } (address)}
                {const row = $derived(address % sectionSize / count)}
                <div role="row" class="absolute inset-x-0 flex px-1.5 whitespace-pre {row % 2 ? 'bg-primary/4' : ''}" style:top="{row * rowHeight}px">
                    <span role="cell" class="shrink-0" style:width="{addressWidth}px">{formatNumber(address, 6)}</span>
                    <span role="cell" class="shrink-0" style:width="{numbersWidth(count)}px">{numbers}</span>
                    {#if hasText}<span role="cell" class="text-tertiary">{text}</span>{/if}
                </div>
            {/each}
        </div>
    </div>
</SiPanel>
