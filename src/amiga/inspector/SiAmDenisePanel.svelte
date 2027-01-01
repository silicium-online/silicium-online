<!-- See SiAmDeniseRegPanel.qml. Bits that belong together are shown as a number. The colors and sprites have their own panels. -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SiLight from '../../emulator/inspector/SiLight.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiSection from '../../emulator/inspector/SiSection.svelte';
    import SiValue from '../../emulator/inspector/SiValue.svelte';
    import { useAmiga } from '../context';

    const { amiga } = useAmiga();
    const { inspector } = amiga;
    const { denise } = $derived(inspector);
    onMount(() => inspector.watch('denise'));

    const [con0, con1, con2, con3, con4] = $derived(denise.bplcon);

    // The same conditions as in Denise.h
    const revision = $derived(amiga.config['DENISE.REVISION']);
    const resolution = $derived(con0 & 0x40 && revision > 0 ? 'Super-Hires' : con0 & 0x8000 ? 'Hires' : 'Lores');
    const isHam = $derived(!!(con0 & 0x800) && (!(con0 & 0x8000) || revision === 2));
    const mode = $derived(isHam ? denise.bitplaneCount < 7 ? 'HAM6' : 'HAM8' : `${denise.bitplaneCount} Bitplane${denise.bitplaneCount === 1 ? '' : 's'}`);
</script>

{#snippet lights(register: number, items: (readonly [string, number])[], style = '')}
    <div class="leading-3.5 {style}">{#each items as [name, mask]}<SiLight {name} on={!!(register & mask)} small />{/each}</div>
{/snippet}

<SiPanel name="denise">
    <div class="grid max-w-140 min-w-95 grid-cols-3 gap-x-3">
        <div class="flex min-w-0 flex-col gap-1.5">
            <SiSection title="Display">
                <output aria-label="Mode" class="text-small flex flex-col leading-3.5"><span>{mode}, {resolution}</span><span>{con0 & 0x400 ? 'Dual' : 'Single'} playfield</span><span>{con0 & 4 ? 'Interlaced' : 'Not interlaced'}</span></output>
            </SiSection>
            <SiSection title="BPLCON0">
                <SiValue name="Register" value={con0} digits={4} small /><SiValue name="BPU" value={denise.bitplaneCount} digits={1} small />
                {@render lights(con0, [['HIRES', 0x8000], ['SHRES', 0x40], ['HAM', 0x800], ['BYPASS', 0x20], ['DPF', 0x400], ['LPEN', 8], ['COLOR', 0x200], ['LACE', 4], ['GAUD', 0x100], ['ERSY', 2], ['UHRES', 0x80], ['ECSENA', 1]], 'grid grid-cols-2 gap-x-1')}
            </SiSection>
            <SiSection title="BPLCON1">
                <SiValue name="Register" value={con1} digits={4} small />
                <div class="flex justify-between"><SiValue name="PF1H" value={con1 & 0xF} digits={2} small /><SiValue name="PF2H" value={con1 >> 4 & 0xF} digits={2} small /></div>
            </SiSection>
        </div>
        <div class="flex min-w-0 flex-col gap-1.5">
            <SiSection title="BPLCON2">
                <SiValue name="Register" value={con2} digits={4} small />
                <div class="flex justify-between"><SiValue name="PF1P" value={con2 & 7} digits={1} small /><SiValue name="PF2P" value={con2 >> 3 & 7} digits={1} small /></div>
                <SiValue name="ZDBPSEL" value={con2 >> 12 & 7} digits={1} small />
                {@render lights(con2, [['ZDBPEN', 0x800], ['ZDCTEN', 0x400], ['KILLEHB', 0x200], ['RDRAM', 0x100], ['SOGEN', 0x80], ['PF2PRI', 0x40]], 'flex flex-col')}
            </SiSection>
            <SiSection title="BPLCON4">
                <SiValue name="Register" value={con4} digits={4} small /><SiValue name="BPLAM" value={con4 >> 8} small />
                <SiValue name="ESPRM" value={con4 >> 4 & 0xF} digits={2} small /><SiValue name="OSPRM" value={con4 & 0xF} digits={2} small />
            </SiSection>
        </div>
        <div class="flex min-w-0 flex-col gap-1.5">
            <SiSection title="BPLCON3">
                <SiValue name="Register" value={con3} digits={4} small />
                <div class="flex justify-between"><SiValue name="BANK" value={con3 >> 13} digits={1} small /><SiValue name="SPRES" value={con3 >> 6 & 3} digits={1} small /></div>
                <SiValue name="PF2OF" value={con3 >> 10 & 7} digits={1} small />
                {@render lights(con3, [['LOCT', 0x200], ['BRDRBLNK', 0x20], ['BRDNTRAN', 0x10], ['BRDSPRT', 2], ['EXTBLKEN', 1]], 'flex flex-col')}
            </SiSection>
            <SiSection title="Display Window">
                <SiValue name="DIWSTRT" value={denise.diwstrt} digits={4} small /><SiValue name="DIWSTOP" value={denise.diwstop} digits={4} small /><SiValue name="DIWHIGH" value={denise.diwhigh} digits={4} small />
                {#each [['H', denise.left, denise.right], ['V', denise.top, denise.bottom]] as const as [name, first, last]}
                    <div class="text-small flex items-center gap-1"><span class="mr-auto">{name}:</span><SiValue name="{name} start" value={first} digits={4} small hidesName />-<SiValue name="{name} stop" value={last} digits={4} small hidesName /></div>
                {/each}
            </SiSection>
        </div>
    </div>
</SiPanel>
