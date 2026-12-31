<script lang="ts">
    import SuBarGroup from '../sulfur/SuBarGroup.svelte';
    import SuBarButton from '../sulfur/SuBarButton.svelte';
    import SuBarDivider from '../sulfur/SuBarDivider.svelte';
    import { switches } from './keys';
    import { models } from './models';
    import { portIcon, portItems } from '../emulator/ports';
    import { useAtari } from './context';

    const { atari, actions } = useAtari();
    const modelItems = $derived(models.map((model) => ({ text: `Atari 2600 (${model.name})`, checked: atari.isModel(model), action: () => actions.powerOnModel(model) })));
</script>

<!-- The most frequent actions come first. On a phone, the row is too narrow for all buttons. The menus offer the same.
     Small icons are packed to the left, except for the ones that aren't related to the machine's state. -->
<div class="small:gap-0 flex items-center justify-between gap-1">
    <div class="small:gap-0 flex gap-1">
        <SuBarGroup>
            <SuBarButton symbol={atari.paused && atari.poweredOn ? 'play-circle' : 'pause-circle'} text={atari.paused && atari.poweredOn ? 'Run' : 'Pause'}
                         enabled={atari.poweredOn} onclick={() => atari.runOrPause()} />
        </SuBarGroup>
        <SuBarGroup>
            <SuBarButton symbol="arrows-clockwise" text="Reset" enabled={atari.poweredOn} onclick={() => atari.hardReset()} />
            <SuBarButton symbol="power" text={atari.poweredOn ? 'Power Off' : 'Power On'} onclick={() => atari.powerOnOrOff()} />
            <div class="large:@max-[440px]:hidden small:@max-[377px]:hidden">
                <SuBarButton symbol="desktop-tower" text="Power On As" enabled={atari.loaded && !atari.starting && !atari.busy && !atari.saving} items={modelItems} />
            </div>
        </SuBarGroup>
    </div>
    <div class="large:@max-[337px]:hidden small:@max-[299px]:hidden flex">
        <SuBarDivider />
        <SuBarGroup>
            <SuBarButton symbol="download-simple" text="Take Snapshot" enabled={atari.canTakeSnapshot} onclick={() => actions.takeSnapshot()} />
            <SuBarButton symbol="upload-simple" text="Restore Latest Snapshot" enabled={atari.canRestoreSnapshot} onclick={() => atari.restoreLatestSnapshot()} />
        </SuBarGroup>
    </div>
    <div class="small:gap-0 flex gap-1">
        <SuBarDivider />
        <SuBarGroup>
            <SuBarButton symbol={portIcon(atari, 0)} text="Control Port 1" items={portItems(atari, 0)} />
            <SuBarButton symbol={portIcon(atari, 1)} text="Control Port 2" items={portItems(atari, 1)} />
        </SuBarGroup>
        <SuBarDivider />
        <SuBarGroup>
            <SuBarButton symbol="squares-four" text="Press Game Select" enabled={atari.poweredOn} onclick={() => atari.pressButton(switches.select)} />
            <SuBarButton symbol="flag-checkered" text="Press Game Reset" enabled={atari.poweredOn} onclick={() => atari.pressButton(switches.reset)} />
        </SuBarGroup>
    </div>
    <div class="small:ml-auto small:gap-0 flex gap-1">
        <div class="large:@max-[409px]:hidden small:@max-[351px]:hidden">
            <SuBarGroup>
                <SuBarButton symbol="terminal-window" text="RetroShell" right enabled={atari.loaded && !atari.starting} checked={atari.shell.isOpen} onclick={() => atari.toggleShell()} />
            </SuBarGroup>
        </div>
        <div class="large:@max-[271px]:hidden small:@max-[234px]:hidden">
            <SuBarGroup>
                <SuBarButton symbol="sliders-horizontal" text="Machine Settings" right enabled={atari.loaded && !atari.starting} onclick={() => actions.showSettings = true} />
            </SuBarGroup>
        </div>
        <div class="large:@max-[373px]:hidden small:@max-[325px]:hidden">
            <SuBarGroup>
                <SuBarButton symbol={actions.fullscreen ? 'corners-in' : 'corners-out'} text="Full Screen" right onclick={() => actions.toggleFullscreen()} />
            </SuBarGroup>
        </div>
    </div>
</div>
