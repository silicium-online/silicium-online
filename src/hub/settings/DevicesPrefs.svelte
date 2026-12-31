<!-- The devices that can be connected to a control port (see DevicesPrefs.qml, MousePrefs.qml, and JoystickPrefs.qml) -->
<script lang="ts" module>
    import type { KeySet } from '../../preferences.svelte';

    // The page opens with the device that was shown last
    let selected = $state<'mouse' | KeySet | `pad${number}`>('mouse');
</script>

<script lang="ts">
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import PrefPage from './PrefPage.svelte';
    import MouseVisualizer from './MouseVisualizer.svelte';
    import JoystickVisualizer from './JoystickVisualizer.svelte';
    import { gamepads } from '../../emulator/gamepads.svelte';

    const items = $derived([
        { text: 'Mouse', value: 'mouse' as const }, { text: 'Keymap 1', value: 'keys' as const }, { text: 'Keymap 2', value: 'keys2' as const },
        ...gamepads.list.map(({ index, name }) => ({ text: name, value: `pad${index}` as const }))
    ]);

    // A game pad may be gone
    const device = $derived(items.some(({ value }) => value === selected) ? selected : 'mouse');
    const pad = $derived(gamepads.list.find(({ index }) => device === `pad${index}`));

    const properties = $derived<[string, string][]>([
        ['Type', device === 'mouse' ? 'Mouse' : pad ? 'Game Pad' : 'Joystick'],
        ...pad ? [['Name', pad.name], ['Layout', pad.isStandard ? 'Standard' : 'Unknown']] as [string, string][] : [],
        ['Status', 'Connected']
    ]);

    let view: HTMLElement;

    // The keyboard belongs to the keymap from now on, and no longer to the combo box
    function select(value: typeof selected) {
        selected = value;
        view.focus();
    }
</script>

<PrefPage heading="Devices Settings" group="controls" names={['mouseSensitivity', 'keys', 'keys2']}>
    {#snippet accessory()}<SuComboBox name="Device" class="w-40 max-w-[35vw]" {items} value={device} onselect={select} />{/snippet}
    <div class="grid min-h-full gap-2 md:grid-cols-2">
        <div class="flex items-center justify-center py-4 outline-none" tabindex="-1" bind:this={view}>
            {#if device === 'mouse'}
                <MouseVisualizer />
            {:else}
                {#key device}<JoystickVisualizer set={pad ? undefined : device as KeySet} pad={pad?.index} />{/key}
            {/if}
        </div>
        <section class="flex flex-col">
            <h3 class="text-tertiary mt-2 mb-1 font-bold">PROPERTIES</h3>
            <div class="bg-surface flex flex-1 flex-col gap-3 rounded-su p-3">
                <dl class="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-1">
                    {#each properties as [name, value] (name)}<dt class="text-secondary text-right">{name}:</dt><dd class="min-w-0 truncate font-bold">{value}</dd>{/each}
                </dl>
                {#if device === 'mouse'}
                    <p class="text-secondary">The sensitivity determines how fast the mouse moves inside the emulator, also if you use your finger on a touch screen.</p>
                {:else if pad && !pad.isStandard}
                    <p class="text-secondary">The browser doesn't know this model, so some of its controls may not work.</p>
                {/if}
                <p class="text-secondary">To use this device, select it for a control port in the toolbar of an emulator.</p>
                {#if device !== 'mouse'}
                    <p class="text-secondary">Some Amiga games support the additional buttons of a CD32 pad. Select "CD32 pad" for the port in the Devices settings of the Amiga to use them. Otherwise, {pad ? 'all buttons of a game pad fire' : 'their keys are ignored'}.</p>
                {/if}
                {#if gamepads.list.length === 0}
                    <p class="text-tertiary mt-auto">To see a game pad here, connect it and press one of its buttons. The browser hides it until then.</p>
                {/if}
            </div>
        </section>
    </div>
</PrefPage>
