<!-- A check box that shows and changes an option of the emulator -->
<script lang="ts">
    import SuCheckBox from '../../sulfur/SuCheckBox.svelte';
    import type { Option } from '../atari.svelte';
    import { useAtari } from '../context';

    const { atari } = useAtari();

    let { option, text, label, on = 1, enabled }: { option: Option, text: string, label?: string, on?: number, enabled?: boolean } = $props();
</script>

<SuCheckBox {text} {label} {enabled} checked={atari.config[option] !== 0} onselect={(checked) => atari.setOption(option, checked ? on : 0)} />
