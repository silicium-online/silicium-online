<!-- The registers the program writes (see Si2600TIARegPanel.qml). Like the PIA panel, this one is made for
     the full height of a column. -->
<script lang="ts">
    import { onMount } from 'svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import SiSection from '../../emulator/inspector/SiSection.svelte';
    import { useAtari } from '../context';
    import Si2600Register from './Si2600Register.svelte';
    import type { Register } from './registers';

    const { inspector } = useAtari().atari;
    onMount(() => inspector.watch('tia'));

    const columns: { title: string, names: Register[], kind?: 'color' }[][] = [
        [{ title: 'Colors', names: ['COLUBK', 'COLUPF', 'COLUP0', 'COLUP1'], kind: 'color' }, { title: 'Playfield', names: ['PF0', 'PF1', 'PF2', 'CTRLPF'] },
         { title: 'Ball', names: ['ENABL', 'HMBL', 'VDELBL'] }, { title: 'Sync', names: ['VSYNC', 'VBLANK'] }],
        [{ title: 'Player 0', names: ['GRP0', 'REFP0', 'NUSIZ0', 'VDELP0', 'HMP0'] }, { title: 'Player 1', names: ['GRP1', 'REFP1', 'NUSIZ1', 'VDELP1', 'HMP1'] },
         { title: 'Missile 0', names: ['ENAM0', 'HMM0', 'RESMP0'] }, { title: 'Missile 1', names: ['ENAM1', 'HMM1', 'RESMP1'] }]
    ];
</script>

<SiPanel name="tia">
    <div class="grid max-w-140 min-w-95 grid-cols-2 gap-x-4">
        {#each columns as sections}
            <div class="flex min-w-0 flex-col gap-5">
                {#each sections as { title, names, kind }}
                    <SiSection {title} class="gap-1.5!">{#each names as name}<Si2600Register {name} {kind} />{/each}</SiSection>
                {/each}
            </div>
        {/each}
    </div>
</SiPanel>
