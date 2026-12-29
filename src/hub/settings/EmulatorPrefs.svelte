<!-- The machine that is created for a dropped file, and the ROMs of the user (see EmulatorPrefs.qml) -->
<script lang="ts">
    import SuSettingsSection from '../../sulfur/SuSettingsSection.svelte';
    import SuComboBox from '../../sulfur/SuComboBox.svelte';
    import SuHelp from '../../sulfur/SuHelp.svelte';
    import SuSymbol from '../../sulfur/SuSymbol.svelte';
    import SuDialog from '../../sulfur/SuDialog.svelte';
    import PrefPage from './PrefPage.svelte';
    import { preferences } from '../../preferences.svelte';
    import { models as atariModels } from '../../atari/models';
    import { floppyModels, originalRom } from '../../amiga/models';
    import { models as c64Models } from '../../c64/models';
    import { originalRom as originalC64Rom, originalRoms } from '../../c64/roms';
    import { library } from '../library.svelte';
    import { romLibrary, romName, type RomInfo } from '../roms.svelte';
    import help from '../../assets/help.png';

    const values = $derived(preferences.emulator);
    const model = $derived(floppyModels.find(({ preset }) => preset === values.amigaModel)!);
    const original = $derived(originalRom(model, romLibrary.roms));

    const status = $derived.by(() => {
        switch (values.amigaRom) {
            case 'native':  return original ? `${romName(original)} from your ROMs` : `${model.rom} is not in your ROMs. AROS is used instead.`;
            case 'diag':    return 'Hardware diagnostics instead of Kickstart';
            default:        return 'Free Kickstart replacement';
        }
    });

    const c64Status = $derived.by(() => {
        if (values.c64Rom === 'native') {
            return originalRoms(romLibrary.roms) ? 'Commodore ROMs from your ROMs' : 'Your ROMs are not complete. The Open ROMs are used instead.';
        }
        return originalC64Rom('C64_VC1541', romLibrary.roms) ? 'Free replacement. The drives use your VC1541 ROM.' : 'Free replacement. The drives need the VC1541 ROM.';
    });

    let removing = $state.raw<RomInfo | null>(null);

    const remove = (rom: RomInfo) => romLibrary.remove(rom).catch((e: Error) => library.error = e.message);
</script>

<PrefPage heading="Emulator Settings" group="emulator">
    <div class="grid md:grid-cols-2">
        <div>
            <SuSettingsSection header="ATARI 2600">
                <SuHelp text="The TV standard of the machine that is created when a cartridge is dropped onto the hub. Automatic picks the one the game was made for. Existing machines don't change.">
                    <SuComboBox label="Quickstart" name="Quickstart Atari model" class="flex-1" value={values.atariModel}
                                onselect={(atariModel) => preferences.set('emulator', { atariModel })}
                                items={atariModels.map(({ name, preset }) => ({ text: name, value: preset }))} />
                </SuHelp>
            </SuSettingsSection>
            <SuSettingsSection header="COMMODORE 64">
                <SuHelp text="The machine that is created when a disk, program, tape, or cartridge is dropped onto the hub. The original ROMs are only used if you own all four of them. Otherwise, the free Open ROMs are installed instead. Existing machines don't change.">
                    <SuComboBox label="Quickstart" name="Quickstart C64 model" class="flex-1" value={values.c64Model}
                                onselect={(c64Model) => preferences.set('emulator', { c64Model })}
                                items={c64Models.map(({ name, preset }) => ({ text: name, value: preset }))} />
                </SuHelp>
                <div class="mr-5.5 ml-21 -mt-2">
                    <SuComboBox name="Quickstart C64 ROMs" value={values.c64Rom} onselect={(c64Rom) => preferences.set('emulator', { c64Rom })}
                                items={[{ text: 'Original ROMs', value: 'native' }, { text: 'Open ROMs', value: 'openroms' }]} />
                    <p class="text-small text-tertiary mt-1">{c64Status}</p>
                </div>
            </SuSettingsSection>
            <SuSettingsSection header="COMMODORE AMIGA">
                <SuHelp text="The machine that is created when a disk is dropped onto the hub. If the original ROM of the model is missing, the free replacement AROS is installed instead. Existing machines don't change.">
                    <SuComboBox label="Quickstart" name="Quickstart model" class="flex-1" value={values.amigaModel}
                                onselect={(amigaModel) => preferences.set('emulator', { amigaModel })}
                                items={floppyModels.map(({ name, preset }) => ({ text: name, value: preset }))} />
                </SuHelp>
                <div class="mr-5.5 ml-21 -mt-2">
                    <SuComboBox name="Quickstart ROM" value={values.amigaRom} onselect={(amigaRom) => preferences.set('emulator', { amigaRom })}
                                items={[{ text: model.rom, value: 'native' }, { text: 'AROS', value: 'aros' }, { text: 'KickSlopStart', value: 'kickslopstart' },
                                        { text: 'DiagROM', value: 'diag' }]} />
                    <p class="text-small text-tertiary mt-1">{status}</p>
                </div>
            </SuSettingsSection>
        </div>
        <SuSettingsSection header="YOUR ROMS">
            <div>
                {#each romLibrary.roms as rom (rom.crc)}
                    <div class="flex items-center gap-2 py-1">
                        <div class="min-w-0 flex-1">
                            <div class="truncate" title={romName(rom)}>{rom.title}</div>
                            <div class="text-small text-tertiary truncate">{[rom.revision, rom.released].filter(Boolean).join(', ')}</div>
                        </div>
                        <button aria-label="Remove {romName(rom)}" title="Remove" class="text-accent flex" onclick={() => removing = rom}><SuSymbol symbol="trash" /></button>
                    </div>
                {:else}
                    <p class="text-tertiary">None</p>
                {/each}
                <p class="text-small text-tertiary mt-2">ROMs you add in the settings of a machine are kept in this browser for your other machines.</p>
            </div>
        </SuSettingsSection>
    </div>
</PrefPage>

{#if removing}
    <SuDialog title="Remove {romName(removing)}?" text="The ROM will be deleted from this browser. This can't be undone. Machines that already use it keep their own copy."
              image={help} okLabel="Remove" cancelable onaccept={remove.bind(null, removing)} onclose={() => removing = null} />
{/if}
