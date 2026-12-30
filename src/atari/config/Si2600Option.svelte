<!-- A combo box that shows and changes an option of the emulator -->
<script lang="ts">
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import type { Option } from '../atari.svelte';
    import { useAtari } from '../context';

    const { atari } = useAtari();

    // The values are the positions of the items if they are not specified
    let { option, items, values, label = '', name = label, enabled = true, class: style = 'flex-1' }: {
        option: Option, items: string[], values?: number[], label?: string, name?: string, enabled?: boolean, class?: string } = $props();
</script>

<SuComboBox {label} {name} {enabled} class={style} value={atari.config[option]}
            items={items.map((text, i) => ({ text, value: values ? values[i] : i }))} onselect={(value) => atari.setOption(option, value)} />
