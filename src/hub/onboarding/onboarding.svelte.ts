// The assistant that creates new machines (see OnboardingController.cpp)

import { floppyModels, originalRom } from '../../amiga/models';
import { models as c64Models } from '../../c64/models';
import { originalRoms } from '../../c64/roms';
import { audio } from '../../emulator/audio.svelte';
import { router } from '../../router.svelte';
import { library } from '../library.svelte';
import { romLibrary } from '../roms.svelte';
import amigaLogo from '../../assets/logo-amiga.webp';
import c64Logo from '../../assets/logo-c64.webp';
import amigaMonitor from '../../assets/monitor-amiga.webp';
import c64Monitor from '../../assets/monitor-c64.webp';
import aros from '../../assets/roms/aros.webp';
import commodore from '../../assets/roms/commodore.webp';
import diag from '../../assets/roms/diag.webp';
import kickslopstart from '../../assets/roms/kickslopstart.webp';
import mega from '../../assets/roms/mega.webp';

export type Option = { value: string, text: string, image: string, enabled?: boolean };

// The computers that can be created, and the ROM that replaces a missing original one
const platforms = {
    C64: { name: 'C64', logo: c64Logo, freeRom: 'openroms' },
    AMIGA: { name: 'Amiga', logo: amigaLogo, freeRom: 'aros' }
};
type Computer = keyof typeof platforms;

export const pages = ['welcome', 'model', 'roms', 'summary'] as const;

class Onboarding {

    page = $state(0);
    forward = $state(true);                     // The direction of the last step
    creating = $state(false);
    platform = $state<Computer>('C64');
    name = $state('');                          // As entered by the user. Empty if the suggestion is used.
    private models = $state<Record<Computer, string>>({ C64: 'PAL', AMIGA: 'A500' });
    private roms = $state<Record<Computer, string>>({ C64: 'native', AMIGA: 'native' });

    readonly computer = $derived(platforms[this.platform]);

    // The original ROM is only used if the user owns it
    private readonly amigaModel = $derived(floppyModels.find(({ preset }) => preset === this.models.AMIGA)!);
    private readonly hasNativeRom = $derived(this.platform === 'AMIGA'
        ? !!originalRom(this.amigaModel, romLibrary.roms) : !!originalRoms(romLibrary.roms));

    get model() { return this.models[this.platform]; }
    set model(value) { this.models[this.platform] = value; }
    get rom() { return this.roms[this.platform] === 'native' && !this.hasNativeRom ? this.computer.freeRom : this.roms[this.platform]; }
    set rom(value) { this.roms[this.platform] = value; }

    readonly modelOptions: Option[] = $derived(this.platform === 'AMIGA'
        ? floppyModels.map(({ name, preset }) => ({ value: preset, text: name.replace('Amiga ', 'A'), image: amigaMonitor }))
        : c64Models.map(({ name, preset }) => ({ value: preset, text: name, image: c64Monitor })));

    readonly romOptions: Option[] = $derived(this.platform === 'AMIGA' ? [
        { value: 'native', text: this.amigaModel.rom, image: commodore, enabled: this.hasNativeRom },
        { value: 'aros', text: 'AROS', image: aros },
        { value: 'kickslopstart', text: 'KickSlopStart', image: kickslopstart },
        { value: 'diag', text: 'DiagROM', image: diag }
    ] : [
        { value: 'native', text: 'Original ROMs', image: commodore, enabled: this.hasNativeRom },
        { value: 'openroms', text: 'Open ROMs', image: mega }
    ]);

    readonly suggestedName = $derived(library.suggestName(this.platform === 'AMIGA'
        ? this.amigaModel.name : c64Models.find(({ preset }) => preset === this.models.C64)!.name));

    start() {
        this.page = 0;
        this.name = '';
    }

    goTo(page: number) {
        if (page === this.page || !pages[page]) return;
        this.forward = page > this.page;
        this.page = page;
    }

    // Creates the machine and starts it
    async create() {

        if (this.creating) return;
        this.creating = true;

        // Browsers only allow sound if it is requested right after the click
        audio.prepare();
        const { platform, model, rom } = this;
        const key = await library.createEmpty({ platform, model, rom, name: this.name.trim() || this.suggestedName });
        this.creating = false;
        if (key) router.open(key);
    }
}

export const onboarding = new Onboarding();
