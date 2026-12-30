<!-- See SiC64RomConfig.qml -->
<script lang="ts">
    import SuSettingsPage from '../../sulfur/SuSettingsPage.svelte';
    import ConfigLock from '../../emulator/ConfigLock.svelte';
    import SiRomDropView from '../../emulator/SiRomDropView.svelte';
    import { romLibrary, type RomInfo } from '../../hub/roms.svelte';
    import { romSlots } from '../roms';
    import { useC64 } from '../context';
    import mega from '../../assets/roms/mega.webp';
    import mos from '../../assets/roms/mos.webp';
    import plain from '../../assets/roms/plain.webp';
    import unknown from '../../assets/roms/unknown.webp';

    const { c64 } = useC64();

    const image = (rom: RomInfo | null) => !rom ? plain : rom.vendor === 'MEGA65' ? mega : rom.vendor === 'COMMODORE' ? mos : unknown;

    const locked = $derived(c64.poweredOn);
    const items = $derived([{ text: 'Install Open ROMs', enabled: !locked, action: () => c64.installOpenRoms() }]);
</script>

<SuSettingsPage heading="ROM Settings" {items}>
    {#snippet accessory()}<ConfigLock {locked} onclick={() => c64.powerOnOrOff()} />{/snippet}

    <div class="flex min-h-full flex-col items-center gap-4 p-2">
        <p class="text-secondary text-center">
            To add a Rom, drag a Rom image file onto one of the chip icons, or click an icon to select a file.
            The files stay on your computer. Original Roms are protected by copyright. Please obey legal regulations.
        </p>
        <div class="grid w-full gap-4 md:grid-cols-2">
            {#each romSlots as slot (slot.type)}
                <SiRomDropView name={slot.name} hint={slot.hint} image={image(c64.roms[slot.type])} rom={c64.roms[slot.type]} enabled={!locked}
                               library={romLibrary.roms.filter(({ type }) => type === slot.type)}
                               oninstall={(source) => c64.installRom(source)} ondelete={() => c64.deleteRom(slot)} />
            {/each}
        </div>
    </div>
</SuSettingsPage>
