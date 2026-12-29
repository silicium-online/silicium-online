<!-- A warning sign, which explains the problem in a tooltip -->
<script lang="ts">
    import SuSymbol from './SuSymbol.svelte';

    let { text }: { text: string } = $props();
</script>

<span role="img" aria-label={text} title={text} class="text-status-warning inline-flex"><SuSymbol symbol="warning" /></span>
