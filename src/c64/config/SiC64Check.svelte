<!-- A check box that shows and changes an option of the emulator -->
<script lang="ts">
    import SuCheckBox from '../../sulfur/SuCheckBox.svelte';
    import { c64, type Option } from '../c64.svelte';

    let { option, text, label, on = 1, enabled }: { option: Option, text: string, label?: string, on?: number, enabled?: boolean } = $props();
</script>

<SuCheckBox {text} {label} {enabled} checked={c64.config[option] !== 0} onselect={(checked) => c64.setOption(option, checked ? on : 0)} />
