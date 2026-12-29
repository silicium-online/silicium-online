<!-- See SiAmHardwareConfig.qml -->
<script lang="ts">
    import SuSettingsPage from '../../sulfur/SuSettingsPage.svelte';
    import SuSettingsSection from '../../sulfur/SuSettingsSection.svelte';
    import ConfigLock from '../../emulator/ConfigLock.svelte';
    import SiAmConfigBox from './SiAmConfigBox.svelte';
    import SiAmOption from './SiAmOption.svelte';
    import { amiga } from '../amiga.svelte';

    // In the order of ModelPreset
    const models = ['Amiga 500', 'Amiga 1000', 'Amiga 2000', 'Amiga 500+', 'Amiga 600', 'Amiga 1200', 'Amiga 3000', 'Amiga 4000', 'CDTV', 'CD32'];

    type Info = [title: string, subtitle: string];
    const cpus: Info[] = [
        ['Motorola MC68000', 'A500, A1000, A2000, CDTV'], ['Motorola MC68010', 'CPU upgrade'], ['Motorola MC68EC020', 'A1200, CD32'],
        ['Motorola MC68020', 'A2620 accelerator'], ['Motorola MC68EC030', 'A4000/030'], ['Motorola MC68030', 'A3000'],
        ['Motorola MC68EC040', 'CPU upgrade'], ['Motorola MC68LC040', 'CPU upgrade'], ['Motorola MC68040', 'A4000/040']];
    const fpus: Info[] = [['', ''], ['Motorola MC68881', 'Floating-point unit'], ['Motorola MC68882', 'Floating-point unit']];
    const denises: Info[] = [['MOS 8362R8', 'A500, A1000, A2000, CDTV'], ['MOS 8373R4', 'A500+, A600'], ['MOS 5721 (Lisa)', 'A1200, CD32, A4000']];
    const cias: Info[] = [['MOS 8520', 'A500, A1000, A2000, A500+, CDTV'], ['MOS 8520PL', 'A600']];
    const rtcs: Info[] = [['', ''], ['MSM6242B', 'A2000, A500+, CDTV'], ['RF5C01A', 'A3000, A4000']];
    const agnuses = (pal: boolean): Info[] => [
        [pal ? 'MOS 8367' : 'MOS 8361', 'A1000, A2000A'], [pal ? 'MOS 8371' : 'MOS 8370', 'Early A500, A2000'],
        ['MOS 8372A', 'Later A500, A2000, CDTV'], ['MOS 8375', 'A500+, A600'], ['MOS 8374 (Alice)', 'A1200, CD32, A4000']];

    const describe = (infos: Info[], revision: number) => ({ title: infos[revision]?.[0], subtitle: infos[revision]?.[1] });

    const config = $derived(amiga.config);
    const locked = $derived(amiga.poweredOn);
    const items = $derived(models.map((text, model) => ({ text, enabled: !locked, action: () => amiga.setModel(model) })));
</script>

<SuSettingsPage heading="Hardware Settings" {items}>
    {#snippet accessory()}<ConfigLock {locked} onclick={() => amiga.powerOnOrOff()} />{/snippet}

    <div class="grid md:grid-cols-2">
        <SuSettingsSection header="CHIPSET">
            <SiAmConfigBox {...describe(cpus, config['CPU.REVISION'])}>
                <SiAmOption option="CPU.REVISION" label="CPU" items={['68000', '68010', '68EC020', '68020', '68EC030', '68030', '68EC040', '68LC040', '68040']} />
                <SiAmOption option="CPU.OVERCLOCKING" name="CPU Speed" items={['7 MHz', '14 MHz', '28 MHz', '56 MHz']} values={[0, 2, 4, 8]} class="w-22.5" />
            </SiAmConfigBox>
            <SiAmConfigBox {...describe(fpus, config['CPU.COPROCESSOR'])}>
                <SiAmOption option="CPU.COPROCESSOR" label="FPU" items={['None', '68881', '68882']} />
            </SiAmConfigBox>
            <SiAmConfigBox {...describe(agnuses(config['AMIGA.VIDEO_FORMAT'] === 0), config['AGNUS.REVISION'])}>
                <SiAmOption option="AGNUS.REVISION" label="Agnus" enabled={!locked} items={['Early OCS', 'OCS', 'ECS (1MB)', 'ECS (2MB)', 'AGA']} />
                <SiAmOption option="AMIGA.VIDEO_FORMAT" name="Video Format" items={['PAL', 'NTSC']} class="w-22.5" />
            </SiAmConfigBox>
            <SiAmConfigBox {...describe(denises, config['DENISE.REVISION'])}>
                <SiAmOption option="DENISE.REVISION" label="Denise" items={['OCS', 'ECS', 'AGA']} />
            </SiAmConfigBox>
            <SiAmConfigBox {...describe(cias, config['CIA.REVISION'])}>
                <SiAmOption option="CIA.REVISION" label="CIAs" items={['DIP', 'PLCC']} />
            </SiAmConfigBox>
            <SiAmConfigBox {...describe(rtcs, config['RTC.MODEL'])}>
                <SiAmOption option="RTC.MODEL" label="RTC" enabled={!locked} items={['None', 'OKI', 'Ricoh']} />
            </SiAmConfigBox>
        </SuSettingsSection>
        <SuSettingsSection header="MOTHERBOARD">
            <SiAmOption option="MOBO.MODEL" label="Model" items={['Amiga 500', 'Amiga 500+', 'Amiga 600', 'Amiga 1000', 'Amiga 2000 (Rev A)',
                'Amiga 2000 (Rev B)', 'Amiga 1200', 'Amiga 3000', 'Amiga 4000', 'CDTV', 'CD32']} />
        </SuSettingsSection>
    </div>
</SuSettingsPage>
