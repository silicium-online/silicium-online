<!-- A combo box that shows and changes an option of the emulator -->
<script lang="ts">
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import type { Option } from '../c64.svelte';
    import { useC64 } from '../context';

    const { c64 } = useC64();

    // The values are the positions of the items if they are not specified
    let { option, items, values, label = '', name = label, enabled = true, class: style = 'flex-1' }: {
        option: Option, items: string[], values?: number[], label?: string, name?: string, enabled?: boolean, class?: string } = $props();
</script>

<SuComboBox {label} {name} {enabled} class={style} value={c64.config[option]}
            items={items.map((text, i) => ({ text, value: values ? values[i] : i }))} onselect={(value) => c64.setOption(option, value)} />
