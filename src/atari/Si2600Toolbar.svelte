<script lang="ts">
    import SuBarGroup from '../sulfur/SuBarGroup.svelte';
    import SuBarButton from '../sulfur/SuBarButton.svelte';
    import SuBarSpacer from '../sulfur/SuBarSpacer.svelte';
    import { switches } from './keys';
    import { models } from './models';
    import { portIcon, portItems } from '../emulator/ports';
    import { layout } from '../layout.svelte';
    import { useAtari } from './context';

    const { atari, actions } = useAtari();
    const modelItems = $derived(models.map((model) => ({ text: `Atari 2600 (${model.name})`, checked: atari.isModel(model), action: () => actions.powerOnModel(model) })));
</script>

<!-- The most frequent actions come first. On a phone, the row is too narrow for all buttons. The menus offer the same.
     Small icons are packed to the left, except for RetroShell and the settings. -->
<div class="small:gap-0 flex items-center justify-between gap-1">
    <div class="small:gap-0 flex gap-1">
        <SuBarGroup>
            <SuBarButton symbol={atari.paused && atari.poweredOn ? 'play-circle' : 'pause-circle'} text={atari.paused && atari.poweredOn ? 'Run' : 'Pause'}
                         enabled={atari.poweredOn} onclick={() => atari.runOrPause()} />
            <SuBarButton symbol="arrows-clockwise" text="Reset" enabled={atari.poweredOn} onclick={() => atari.hardReset()} />
            <SuBarButton symbol="power" text={atari.poweredOn ? 'Power Off' : 'Power On'} onclick={() => atari.powerOnOrOff()} />
            <div class="large:@max-[403px]:hidden small:@max-[375px]:hidden">
                <SuBarButton symbol="desktop-tower" text="Power On As" enabled={atari.loaded && !atari.starting && !atari.busy && !atari.saving} items={modelItems} />
            </div>
        </SuBarGroup>
    </div>
    <div class="large:@max-[341px]:hidden small:@max-[319px]:hidden flex">
        <SuBarSpacer />
        <SuBarGroup>
            <SuBarButton symbol="download-simple" text="Take Snapshot" enabled={atari.canTakeSnapshot} onclick={() => actions.takeSnapshot()} />
            <SuBarButton symbol="upload-simple" text="Restore Latest Snapshot" enabled={atari.canRestoreSnapshot} onclick={() => atari.restoreLatestSnapshot()} />
        </SuBarGroup>
    </div>
    <div class="small:gap-0 flex gap-1">
        <SuBarSpacer />
        <SuBarGroup>
            <SuBarButton symbol={portIcon(atari, 0)} text="Control Port 1" items={portItems(atari, 0)} />
            <SuBarButton symbol={portIcon(atari, 1)} text="Control Port 2" items={portItems(atari, 1)} />
        </SuBarGroup>
        <SuBarSpacer />
        <SuBarGroup>
            <SuBarButton symbol="squares-four" text="Press Game Select" enabled={atari.poweredOn} onclick={() => atari.pressButton(switches.select)} />
            <SuBarButton symbol="flag-checkered" text="Press Game Reset" enabled={atari.poweredOn} onclick={() => atari.pressButton(switches.reset)} />
        </SuBarGroup>
    </div>
    <div class="small:mx-auto large:@max-[275px]:hidden small:@max-[250px]:hidden">
        <SuBarGroup>
            {#if !layout.isPhone}
                <div class="large:@max-[434px]:hidden small:@max-[403px]:hidden">
                    <SuBarButton symbol="bug" text="Inspector" right enabled={atari.loaded} checked={actions.showInspector} onclick={() => actions.showInspector = !actions.showInspector} />
                </div>
            {/if}
            <div class="large:@max-[372px]:hidden small:@max-[347px]:hidden"><SuBarButton symbol="terminal-window" text="RetroShell" right enabled={atari.loaded && !atari.starting} checked={atari.shell.isOpen} onclick={() => atari.toggleShell()} /></div>
            <SuBarButton symbol="sliders-horizontal" text="Machine Settings" right enabled={atari.loaded && !atari.starting} onclick={() => actions.showSettings = true} />
        </SuBarGroup>
    </div>
    <!-- Large buttons are distributed evenly, with space on the right, too -->
    <div class="small:hidden"></div>
</div>
