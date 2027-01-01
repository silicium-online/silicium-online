<!-- See SiAmDeniseRegPanel.qml. Bits that belong together are shown as a number. The colors and sprites have their own panels.
     Like the Agnus panel, this one is made for the full height of a column. -->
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

{#snippet lights(register: number, items: (readonly [string, number])[])}
    <div class="mt-1 flex flex-col gap-0.5">{#each items as [name, mask]}<SiLight {name} on={!!(register & mask)} />{/each}</div>
{/snippet}

<SiPanel name="denise">
    <div class="grid max-w-140 min-w-95 grid-cols-3 gap-x-4">
        <div class="flex min-w-0 flex-col gap-5">
            <SiSection title="Display" class="gap-1.5!">
                <output aria-label="Mode" class="flex flex-col gap-0.5"><span>{mode}, {resolution}</span><span>{con0 & 0x400 ? 'Dual' : 'Single'} playfield</span><span>{con0 & 4 ? 'Interlaced' : 'Not interlaced'}</span></output>
            </SiSection>
            <SiSection title="BPLCON0" class="gap-1.5!">
                <SiValue name="Register" value={con0} digits={4} />
                <SiValue name="BPU" value={denise.bitplaneCount} digits={1} />
                {@render lights(con0, [['HIRES', 0x8000], ['HAM', 0x800], ['DPF', 0x400], ['COLOR', 0x200], ['GAUD', 0x100], ['UHRES', 0x80], ['SHRES', 0x40], ['BYPASS', 0x20], ['LPEN', 8], ['LACE', 4], ['ERSY', 2], ['ECSENA', 1]])}
            </SiSection>
            <SiSection title="BPLCON1" class="gap-1.5!">
                <SiValue name="Register" value={con1} digits={4} />
                <SiValue name="PF1H" value={con1 & 0xF} digits={2} />
                <SiValue name="PF2H" value={con1 >> 4 & 0xF} digits={2} />
            </SiSection>
        </div>
        <div class="flex min-w-0 flex-col gap-5">
            <SiSection title="BPLCON2" class="gap-1.5!">
                <SiValue name="Register" value={con2} digits={4} />
                <SiValue name="PF1P" value={con2 & 7} digits={1} />
                <SiValue name="PF2P" value={con2 >> 3 & 7} digits={1} />
                <SiValue name="ZDBPSEL" value={con2 >> 12 & 7} digits={1} />
                {@render lights(con2, [['ZDBPEN', 0x800], ['ZDCTEN', 0x400], ['KILLEHB', 0x200], ['RDRAM', 0x100], ['SOGEN', 0x80], ['PF2PRI', 0x40]])}
            </SiSection>
            <SiSection title="BPLCON4" class="gap-1.5!">
                <SiValue name="Register" value={con4} digits={4} />
                <SiValue name="BPLAM" value={con4 >> 8} />
                <SiValue name="ESPRM" value={con4 >> 4 & 0xF} digits={2} />
                <SiValue name="OSPRM" value={con4 & 0xF} digits={2} />
            </SiSection>
        </div>
        <div class="flex min-w-0 flex-col gap-5">
            <SiSection title="BPLCON3" class="gap-1.5!">
                <SiValue name="Register" value={con3} digits={4} />
                <SiValue name="BANK" value={con3 >> 13} digits={1} />
                <SiValue name="PF2OF" value={con3 >> 10 & 7} digits={1} />
                <SiValue name="SPRES" value={con3 >> 6 & 3} digits={1} />
                {@render lights(con3, [['LOCT', 0x200], ['BRDRBLNK', 0x20], ['BRDNTRAN', 0x10], ['BRDSPRT', 2], ['EXTBLKEN', 1]])}
            </SiSection>
            <SiSection title="Display Window" class="gap-1.5!">
                <SiValue name="DIWSTRT" value={denise.diwstrt} digits={4} />
                <SiValue name="DIWSTOP" value={denise.diwstop} digits={4} />
                <SiValue name="DIWHIGH" value={denise.diwhigh} digits={4} />
                <div class="mt-2 flex flex-col gap-1.5">
                    <SiValue name="H Start" value={denise.left} digits={4} />
                    <SiValue name="H Stop" value={denise.right} digits={4} />
                    <SiValue name="V Start" value={denise.top} digits={4} />
                    <SiValue name="V Stop" value={denise.bottom} digits={4} />
                </div>
            </SiSection>
        </div>
    </div>
</SiPanel>
