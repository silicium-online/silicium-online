<!-- See SiAmMemoryConfig.qml -->
<script lang="ts">
    import SuSettingsPage from '../../sulfur/SuSettingsPage.svelte';
    import SuSettingsSection from '../../sulfur/SuSettingsSection.svelte';
    import SuWarning from '../../sulfur/SuWarning.svelte';
    import ConfigLock from '../../emulator/ConfigLock.svelte';
    import SiAmConfigBox from './SiAmConfigBox.svelte';
    import SiAmOption from './SiAmOption.svelte';
    import { maxZ3Ram } from '../workspace';
    import { useAmiga } from '../context';

    const { amiga } = useAmiga();

    const config = $derived(amiga.config);
    const locked = $derived(amiga.poweredOn);

    // The amount of Chip Ram each Agnus is able to address
    const limit = $derived([512, 512, 1024, 2048, 2048][config['AGNUS.REVISION']]);

    const range = (start: number, size: number, digits: number) => [start, start + size * 1024 - 1]
        .map((address) => '0x' + address.toString(16).toUpperCase().padStart(digits, '0')).join(' - ');

    const ram = (start: number, size: number) => size === 0 ? {} : { title: 'DRAM', subtitle: range(start, size, 6) };

    function ram32(start: number, size: number) {
        if (size === 0) return {};
        if (![7, 8].includes(config['MOBO.MODEL'])) return { title: 'Not accessible', subtitle: 'Requires an A3000 or A4000' };
        if (config['CPU.REVISION'] <= 2) return { title: 'Not accessible', subtitle: 'Requires a 32-bit CPU' };
        return { title: 'DRAM', subtitle: range(start, size, 8) };
    }

    // Describes the items of a combo box
    const sizes = (values: number[], unit = 1) =>
        ({ values, items: values.map((size) => size === 0 ? 'None' : `${size / unit} ${unit === 1 ? 'KB' : 'MB'}`) });
</script>

<SuSettingsPage heading="Memory Settings">
    {#snippet accessory()}<ConfigLock {locked} onclick={() => amiga.powerOnOrOff()} />{/snippet}

    <div class="grid md:grid-cols-2">
        <SuSettingsSection header="MEMORY">
            <SiAmConfigBox {...ram(0, config['MEM.CHIP_RAM'])}>
                <SiAmOption option="MEM.CHIP_RAM" label="Chip RAM" enabled={!locked} {...sizes([256, 512, 1024, 2048])} />
                {#if config['MEM.CHIP_RAM'] > limit}
                    <SuWarning text="Chip Ram is not fully usable. The selected Agnus revision is limited to address {limit} KB." />
                {/if}
            </SiAmConfigBox>
            <SiAmConfigBox {...ram(0xC00000, config['MEM.SLOW_RAM'])}>
                <SiAmOption option="MEM.SLOW_RAM" label="Slow RAM" enabled={!locked} {...sizes([0, 256, 512, 768, 1024, 1280, 1536])} />
            </SiAmConfigBox>
            <SiAmConfigBox {...ram(0x200000, config['MEM.FAST_RAM'])}>
                <SiAmOption option="MEM.FAST_RAM" label="Fast RAM" enabled={!locked} {...sizes([0, 64, 128, 256, 512, 1024, 2048, 4096, 8192])} />
            </SiAmConfigBox>
            <SiAmConfigBox {...ram32(0x08000000 - config['MEM.MOBO_RAM'] * 1024, config['MEM.MOBO_RAM'])}>
                <SiAmOption option="MEM.MOBO_RAM" label="Mobo RAM" enabled={!locked} {...sizes([0, 1024, 2048, 4096, 8192, 16384], 1024)} />
            </SiAmConfigBox>
            <SiAmConfigBox {...ram32(0x40000000, config['MEM.Z3_RAM'])}>
                <SiAmOption option="MEM.Z3_RAM" label="Z3 RAM" enabled={!locked} {...sizes([0, 16384, 32768, 65536, maxZ3Ram], 1024)} />
            </SiAmConfigBox>
        </SuSettingsSection>
        <SuSettingsSection header="MEMORY PROPERTIES">
            <SiAmOption option="MEM.RAM_INIT_PATTERN" label="Init Pattern" items={['All zeroes', 'All ones', 'Randomized']} />
            <SiAmOption option="MEM.UNMAPPING_TYPE" label="Unmapped" items={['Floating', 'All zeroes', 'All ones']} />
        </SuSettingsSection>
    </div>
</SuSettingsPage>
