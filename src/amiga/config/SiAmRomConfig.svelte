<!-- See SiAmRomConfig.qml -->
<script lang="ts">
    import SuSettingsPage from '../../sulfur/SuSettingsPage.svelte';
    import ConfigLock from '../../emulator/ConfigLock.svelte';
    import SiRomDropView from '../../emulator/SiRomDropView.svelte';
    import SiAmOption from './SiAmOption.svelte';
    import { romLibrary, type RomInfo } from '../../hub/roms.svelte';
    import { bundledRoms } from '../roms';
    import { useAmiga } from '../context';

    const { amiga } = useAmiga();

    const images = import.meta.glob<string>('../../assets/roms/*.webp', { eager: true, import: 'default' });
    const vendors: Record<string, string> = {
        COMMODORE: 'commodore', HYPERION: 'hyperion', AROS: 'aros', EMUTOS: 'emutos', THAOLIA: 'kickslopstart' };

    function image(rom: RomInfo | null) {
        const name = !rom ? 'plain' : rom.type === 'AMIGA_DIAG' ? 'diag' : rom.type === 'AMIGA_DEMO' ? 'demo' : vendors[rom.vendor] ?? 'unknown';
        return images[`../../assets/roms/${name}.webp`];
    }

    const locked = $derived(amiga.poweredOn);
    const roms = $derived(romLibrary.roms.filter(({ platform }) => platform === 'AMIGA'));
    const items = $derived(bundledRoms.map((rom) =>
        ({ text: `Install ${rom.name}`, enabled: !locked, action: () => amiga.installBundledRom(rom) })));
</script>

<SuSettingsPage heading="ROM Settings" {items}>
    {#snippet accessory()}<ConfigLock {locked} onclick={() => amiga.powerOnOrOff()} />{/snippet}

    <div class="flex min-h-full flex-col items-center gap-4 p-2">
        <p class="text-secondary text-center">
            To add a Rom, drag a Rom image file onto one of the chip icons, or click an icon to select a file.
            The files stay on your computer. Original Roms are protected by copyright. Please obey legal regulations.
        </p>
        <SiRomDropView name="Kickstart Rom or Boot Rom" hint="Required" image={image(amiga.rom)} rom={amiga.rom} enabled={!locked}
                       library={roms.filter(({ ext }) => !ext)} oninstall={(source) => amiga.installRom(source, false)} ondelete={() => amiga.deleteRom(false)} />
        <SiRomDropView name="Kickstart Rom Extension" hint="Optional" image={image(amiga.ext)} rom={amiga.ext} enabled={!locked}
                       library={roms.filter(({ ext }) => ext)} oninstall={(source) => amiga.installRom(source, true)} ondelete={() => amiga.deleteRom(true)}>
            {#snippet extra()}
                {#if amiga.ext}<SiAmOption option="MEM.EXT_START" label="Location" items={['$E00000', '$F00000']} values={[0xE0, 0xF0]} enabled={!locked} class="" />{/if}
            {/snippet}
        </SiRomDropView>
    </div>
</SuSettingsPage>
