<!-- Tells something about the app -->
<script lang="ts">
    import { actions } from './HubActions.svelte';
    import github from '../assets/github.svg';
</script>

<div class="text-secondary text-small flex h-6.5 items-center gap-3 px-2">
    <a href="https://github.com/silicium-online/silicium-online" target="_blank" rel="noopener" title="Show the source code on GitHub"
       class="hover:text-primary flex items-center gap-1.5">
        <span class="size-4 bg-current" style:mask={`url("${github}") center / contain no-repeat`}></span>
        Silicium Online
    </a>
    <span class="text-tertiary min-w-0 flex-1 truncate">An early version</span>
    <button class="hover:text-primary" onclick={() => actions.showImpressum = true}>Impressum</button>
</div>
