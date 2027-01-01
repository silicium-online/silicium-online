<!-- The addresses at which the machine is paused. Breakpoints belong to instructions, and watchpoints to memory cells. -->
<script lang="ts">
    import SiGuardList from '../../emulator/inspector/SiGuardList.svelte';
    import SiPanel from '../../emulator/inspector/SiPanel.svelte';
    import { useAmiga } from '../context';

    const { amiga } = useAmiga();
    const { inspector } = amiga;
    const lists = $derived([{ title: 'Breakpoints', guards: inspector.breakpoints }, { title: 'Watchpoints', guards: inspector.watchpoints }]);
</script>

<SiPanel name="breakpoints">
    <div class="flex h-full min-w-80 gap-2">
        {#each lists as { title, guards }, i}
            {const list = $derived(i ? 1 : 0)}
            <section aria-label={title} class="flex min-w-0 flex-1 flex-col gap-1">
                <h3>{title}</h3>
                <SiGuardList {guards} digits={amiga.addressDigits} onadd={(address) => inspector.add(list, address)} onmove={(nr, address) => inspector.move(list, nr, address)}
                             ontoggle={(nr) => inspector.toggle(list, nr)} onremove={(nr) => inspector.remove(list, nr)} />
            </section>
        {/each}
    </div>
</SiPanel>
