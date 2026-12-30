<!-- See SiAmVideoConfig.qml -->
<script lang="ts">
    import SuKnob from '../../sulfur/SuKnob.svelte';
    import SiAmConfigPage from './SiAmConfigPage.svelte';
    import SiAmOption from './SiAmOption.svelte';
    import type { Option } from '../amiga.svelte';
    import { useAmiga } from '../context';

    const { amiga } = useAmiga();

    const config = $derived(amiga.config);
    const colorAdjustable = $derived(config['MON.PALETTE'] !== 1);
</script>

{#snippet knob(text: string, option: Option, max: number, enabled: boolean)}
    <SuKnob {text} {max} {enabled} value={config[option]} onmoved={(value) => amiga.setOption(option, value)} />
{/snippet}

{#snippet row(option: Option, label: string, items: string[])}
    <SiAmOption {option} {label} {items} class="col-span-3 w-full max-w-75 md:col-span-1" />
{/snippet}

<SiAmConfigPage heading="Video Settings" options={['MON.PALETTE', 'MON.BRIGHTNESS', 'MON.CONTRAST', 'MON.SATURATION', 'MON.ZOOM', 'MON.HZOOM', 'MON.VZOOM',
        'MON.CENTER', 'MON.HCENTER', 'MON.VCENTER', 'MON.FLICKER_FIXER', 'MON.FLICKER_JITTER', 'VID.WHITE_NOISE']}>
    <section class="p-3">
        <h3 class="text-tertiary mb-2 font-bold">MONITOR</h3>
        <div class="grid grid-cols-3 items-center gap-4 md:grid-cols-[300px_repeat(3,75px)]">
            {@render row('MON.PALETTE', 'Palette', ['Standard Colors', 'RGB', 'Black and White', 'Paper White', 'Green', 'Amber', 'Sepia'])}
            {@render knob('BRIGHTNESS', 'MON.BRIGHTNESS', 100, colorAdjustable)}
            {@render knob('CONTRAST', 'MON.CONTRAST', 100, colorAdjustable)}
            {@render knob('COLOR', 'MON.SATURATION', 100, colorAdjustable)}
            {@render row('MON.ZOOM', 'Zoom', ['Custom', 'Narrow', 'Wide', 'Extreme'])}
            {@render knob('H ZOOM', 'MON.HZOOM', 1000, config['MON.ZOOM'] === 0)}
            {@render knob('V ZOOM', 'MON.VZOOM', 1000, config['MON.ZOOM'] === 0)}
            <span></span>
            {@render row('MON.CENTER', 'Center', ['Custom', 'Automatic'])}
            {@render knob('H CENTER', 'MON.HCENTER', 1000, config['MON.CENTER'] === 0)}
            {@render knob('V CENTER', 'MON.VCENTER', 1000, config['MON.CENTER'] === 0)}
        </div>
    </section>
    <section class="p-3">
        <h3 class="text-tertiary mb-2 font-bold">EFFECTS</h3>
        <div class="grid grid-cols-3 items-center gap-4 md:grid-cols-[300px_repeat(3,75px)]">
            {@render row('MON.FLICKER_FIXER', 'Flicker fixer', ['Disabled', 'Enabled'])}
            {@render knob('JITTER', 'MON.FLICKER_JITTER', 1000, !config['MON.FLICKER_FIXER'])}
            <span class="col-span-2"></span>
            {@render row('VID.WHITE_NOISE', 'Off state', ['Black', 'White noise'])}
        </div>
    </section>
</SiAmConfigPage>
