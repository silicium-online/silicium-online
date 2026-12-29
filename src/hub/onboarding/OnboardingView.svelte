<!-- Creates a new machine step by step (see OnboardingView.qml) -->
<script lang="ts">
    import { cubicOut } from 'svelte/easing';
    import { fly } from 'svelte/transition';
    import SuSymbol from '../../sulfur/SuSymbol.svelte';
    import OnboardingOptions from './OnboardingOptions.svelte';
    import { onboarding, type Computer, type Option } from './onboarding.svelte';
    import amigaLogo from '../../assets/logo-amiga.webp';
    import atariLogo from '../../assets/logo-atari.webp';
    import c64Logo from '../../assets/logo-c64.webp';

    const computers: Option[] = [
        { value: 'ATARI2600', text: 'Atari 2600', image: atariLogo },
        { value: 'C64', text: 'C64', image: c64Logo },
        { value: 'AMIGA', text: 'Amiga', image: amigaLogo }
    ];

    const page = $derived(onboarding.pages[onboarding.page]);
    const { name, logo } = $derived(onboarding.computer);

    const romText = $derived(onboarding.platform === 'AMIGA'
        ? 'For legal reasons, the original Amiga ROMs are not included. Once you have added the ROM of the selected model in the settings of a machine, it is used by default. Until then, start with one of the Kickstart replacements or DiagROM.'
        : 'For legal reasons, the original ROMs are not included. Once you have added the Basic, Kernal, Character, and VC1541 ROMs in the settings of a C64, they are used by default. Until then, start with the free M.E.G.A. Open ROMs. Disks can only be used with the VC1541 ROM.');
</script>

{#snippet header(title: string, text: string, image?: string)}
    <div class="text-center">
        <h1 class="flex items-center justify-center gap-2 text-[28px] font-semibold max-sm:text-[22px]">
            {#if image}<img src={image} alt="" class="size-8 object-contain">{/if}{title}
        </h1>
        <p class="text-large max-sm:text-regular mx-auto mt-2 max-w-160 text-white/75">{text}</p>
    </div>
{/snippet}

{#snippet arrow(delta: 1 | -1)}
    <button aria-label={delta > 0 ? 'Next Page' : 'Previous Page'} disabled={!onboarding.pages[onboarding.page + delta]}
            class="flex size-8 items-center justify-center rounded-su border border-white/25 bg-white/5 active:border-white active:bg-white/25 disabled:text-white/30"
            onclick={() => onboarding.goTo(onboarding.page + delta)}><SuSymbol symbol={delta > 0 ? 'caret-right' : 'caret-left'} size={24} /></button>
{/snippet}

<section aria-label="New Virtual Machine" class="absolute inset-0 flex flex-col overflow-hidden text-white">
    <div class="relative min-h-0 flex-1">
        {#key page}
            <div class="absolute inset-0 overflow-y-auto" in:fly|local={{ x: onboarding.forward ? '100%' : '-100%', opacity: 1, duration: 400, easing: cubicOut }}>
                <div class="flex min-h-full flex-col items-center justify-evenly gap-5 p-5 max-sm:p-3">
                    {#if page === 'welcome'}
                        {@render header('Getting Started', 'We’ll have you ready in just a few steps. Start by selecting the computer you want to emulate.')}
                        <OnboardingOptions label="Computer" options={computers} value={onboarding.platform} onselect={(value) => onboarding.platform = value as Computer} />
                    {:else if page === 'model'}
                        {#if onboarding.platform === 'ATARI2600'}
                            {@render header('TV Standard', 'The consoles sold in different regions produce different colors and frame rates. Automatic picks the one the game was made for.', logo)}
                        {:else}
                            {@render header('Model', `Please select the ${name} model you want to emulate.`, logo)}
                        {/if}
                        <OnboardingOptions label={onboarding.platform === 'ATARI2600' ? 'TV Standard' : 'Model'} options={onboarding.modelOptions} columns={Math.min(4, onboarding.modelOptions.length)}
                                           value={onboarding.model} onselect={(value) => onboarding.model = value} />
                    {:else if page === 'roms'}
                        {@render header('ROMs', romText, logo)}
                        <OnboardingOptions label="ROMs" options={onboarding.romOptions} value={onboarding.rom} onselect={(value) => onboarding.rom = value} />
                    {:else}
                        {@render header('Almost Done!', 'Name your virtual machine and click Create.', logo)}
                        <form class="w-4/5 max-w-160 max-sm:w-full" onsubmit={(e) => { e.preventDefault(); onboarding.create(); }}>
                            <label for="machine-name" class="text-white/75">Machine Name</label>
                            <div class="text-large mt-2 flex gap-4 max-sm:gap-2">
                                <input id="machine-name" maxlength="100" autocomplete="off" spellcheck="false" placeholder={onboarding.suggestedName} bind:value={onboarding.name}
                                       class="h-9.5 min-w-0 flex-1 rounded-su border border-white/40 bg-white/15 px-2.5 outline-none select-text placeholder:text-white/60 focus:border-white focus:bg-white/25">
                                <button disabled={onboarding.creating}
                                        class="w-24 rounded-su border border-white/25 bg-white/5 hover:bg-white/15 active:border-white active:bg-white/25 disabled:text-white/30">Create</button>
                            </div>
                        </form>
                    {/if}
                </div>
            </div>
        {/key}
    </div>
    <nav aria-label="Pages" class="flex items-center justify-center gap-2.5 p-3">
        {@render arrow(-1)}
        {#each onboarding.pages as _, i}
            <button aria-label="Page {i + 1}" aria-current={i === onboarding.page ? 'step' : undefined} class="flex size-4 items-center justify-center" onclick={() => onboarding.goTo(i)}>
                <span class="size-2 rounded-full bg-white transition-opacity duration-250 {i === onboarding.page ? '' : 'opacity-40'}"></span>
            </button>
        {/each}
        {@render arrow(1)}
    </nav>
</section>
