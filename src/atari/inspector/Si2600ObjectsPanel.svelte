<!-- What the registers of the TIA mean (see Si2600TIAIntPanel.qml) -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SiLight from '../../emulator/inspector/SiLight.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiSection from '../../emulator/inspector/SiSection.svelte';
    import SiValue from '../../emulator/inspector/SiValue.svelte';
    import { useAtari } from '../context';
    import { registers, type Register } from './registers';

    const { inspector } = useAtari().atari;
    onMount(() => inspector.watch('tia'));

    const reg = $derived((name: Register) => inspector.tia.registers[registers.indexOf(name)]);

    // The lower bits of NUSIZ0 and NUSIZ1
    const copies = ['One copy', 'Two copies (close)', 'Two copies (medium)', 'Three copies (close)', 'Two copies (wide)', 'Double size', 'Three copies (medium)', 'Quadruple size'];

    // The upper bits are a signed number. Positive values move the object to the left.
    function motion(value: number) {
        const distance = (value >> 4) - (value & 0x80 ? 16 : 0);
        return distance > 0 ? `${distance} left` : distance < 0 ? `${-distance} right` : 'None';
    }
    const size = (value: number) => `${1 << (value >> 4 & 3)} px`;

    const players = $derived(([['GRP0', 'HMP0', 'NUSIZ0', 'REFP0', 'VDELP0'], ['GRP1', 'HMP1', 'NUSIZ1', 'REFP1', 'VDELP1']] as const).map((names) => names.map(reg)));
    const dots = $derived([
        { title: 'Missile 0', size: size(reg('NUSIZ0')), motion: motion(reg('HMM0')), enabled: !!(reg('ENAM0') & 2), flag: 'Locked', on: !!(reg('RESMP0') & 2) },
        { title: 'Missile 1', size: size(reg('NUSIZ1')), motion: motion(reg('HMM1')), enabled: !!(reg('ENAM1') & 2), flag: 'Locked', on: !!(reg('RESMP1') & 2) },
        { title: 'Ball', size: size(reg('CTRLPF')), motion: motion(reg('HMBL')), enabled: !!(reg('ENABL') & 2), flag: 'Delayed', on: !!(reg('VDELBL') & 1) }
    ]);
    const colors = [['Background', 'COLUBK'], ['Playfield', 'COLUPF'], ['Player 0', 'COLUP0'], ['Player 1', 'COLUP1']] as const;
</script>

{#snippet text(name: string, value: string)}
    <span class="text-small flex justify-between gap-1 leading-3.75 whitespace-nowrap">{name}:<output aria-label={name}>{value}</output></span>
{/snippet}

<SiPanel name="objects">
    <div class="flex max-w-140 min-w-95 flex-col gap-2">
        <div class="grid grid-cols-2 gap-x-3">
            {#each players as [graphics, move, number, reflected, delayed], i}
                <SiSection title="Player {i}">
                    <div class="flex justify-between"><SiValue name="Graphics" value={graphics} /><SiValue name="Graphics" value={graphics} binary hidesName /></div>
                    {@render text('Copies', copies[number & 7])}{@render text('Motion', motion(move))}
                    <div class="grid grid-cols-2 leading-3.75"><SiLight name="Reflected" on={!!(reflected & 8)} small /><SiLight name="Delayed" on={!!(delayed & 1)} small /></div>
                </SiSection>
            {/each}
        </div>
        <div class="grid grid-cols-3 gap-x-3">
            {#each dots as { title, size, motion, enabled, flag, on }}
                <SiSection {title}>
                    {@render text('Size', size)}{@render text('Motion', motion)}
                    <div class="grid grid-cols-2 leading-3.75"><SiLight name="Enabled" on={enabled} small /><SiLight name={flag} {on} small /></div>
                </SiSection>
            {/each}
        </div>
        <div class="grid grid-cols-2 gap-x-3">
            <SiSection title="Playfield">
                {#each ['PF0', 'PF1', 'PF2'] as const as name}
                    <div class="flex justify-between"><div class="w-18"><SiValue {name} value={reg(name)} /></div><SiValue {name} value={reg(name)} binary hidesName /></div>
                {/each}
                <div class="flex justify-between leading-3.75">
                    <SiLight name="Reflected" on={!!(reg('CTRLPF') & 1)} small /><SiLight name="Score" on={!!(reg('CTRLPF') & 2)} small /><SiLight name="Priority" on={!!(reg('CTRLPF') & 4)} small />
                </div>
            </SiSection>
            <SiSection title="Colors">
                {#each colors as [title, name]}
                    <div class="flex items-center gap-1.5">
                        <div class="flex-1"><SiValue name={title} value={reg(name)} /></div>
                        <span role="img" aria-label="Color of the {title}" class="h-4 w-10 rounded-[3px] border border-black/40" style:background-color={inspector.palette[reg(name) >> 1]}></span>
                    </div>
                {/each}
            </SiSection>
        </div>
    </div>
</SiPanel>
