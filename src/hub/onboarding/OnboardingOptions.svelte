<!-- A row of large tiles, one of which is selected (see OnboardingOption.qml) -->
<script lang="ts">
    import type { Option } from './onboarding.svelte';

    let { label, options, value, columns = options.length, onselect }: {
        label: string, options: Option[], value: string, columns?: number, onselect: (value: string) => void } = $props();
</script>

<div role="radiogroup" aria-label={label} class="grid w-full justify-center gap-5 max-sm:gap-2" style:grid-template-columns="repeat({columns}, minmax(0, 8.5rem))">
    {#each options as { value: option, text, image, enabled = true } (option)}
        <label class="flex aspect-square min-w-0 flex-col items-center gap-2 rounded-lg p-2.5 transition-opacity has-focus-visible:outline-2 has-focus-visible:outline-offset-2 max-sm:gap-1 max-sm:p-1.5
                      {option === value ? 'border-3 border-white bg-white/25' : 'border border-white/25 bg-white/5 text-white/75'}
                      {!enabled ? 'opacity-30' : option === value ? '' : 'hover:bg-white/15'}">
            <input type="radio" class="sr-only" name={label} checked={option === value} disabled={!enabled} onchange={() => onselect(option)}>
            <img src={image} alt="" class="min-h-0 w-full flex-1 object-contain {option === value ? '' : 'opacity-60'}">
            <span class="text-large max-sm:text-small max-w-full truncate {option === value ? 'font-bold' : ''}">{text}</span>
        </label>
    {/each}
</div>
