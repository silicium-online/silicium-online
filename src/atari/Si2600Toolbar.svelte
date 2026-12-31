<script lang="ts">
    import SuBarGroup from '../sulfur/SuBarGroup.svelte';
    import SuBarButton from '../sulfur/SuBarButton.svelte';
    import { switches } from './keys';
    import { portIcon, portItems } from '../emulator/ports';
    import { useAtari } from './context';

    const { atari, actions } = useAtari();
</script>

<!-- On a small phone, the row is too narrow for all buttons. The menus offer the same. -->
<div class="flex items-center justify-between">
    <div class="flex gap-1">
        <!-- On a phone, the row is too narrow for all buttons. The menus offer the same. -->
        <div class="@max-[256px]:hidden"><SuBarGroup><SuBarButton symbol="sliders-horizontal" text="Machine Settings" enabled={atari.loaded && !atari.starting} onclick={() => actions.showSettings = true} /></SuBarGroup></div>
        <div class="@max-[400px]:hidden"><SuBarGroup><SuBarButton symbol="folder-open" text="Attach Cartridge" onclick={() => actions.choose()} /></SuBarGroup></div>
        <div class="@max-[440px]:hidden"><SuBarGroup><SuBarButton symbol="terminal-window" text="RetroShell" enabled={atari.loaded && !atari.starting} checked={atari.shell.isOpen} onclick={() => atari.toggleShell()} /></SuBarGroup></div>
    </div>
    <SuBarGroup>
        <SuBarButton symbol={portIcon(atari, 0)} text="Control Port 1" items={portItems(atari, 0)} />
        <SuBarButton symbol={portIcon(atari, 1)} text="Control Port 2" items={portItems(atari, 1)} />
    </SuBarGroup>
    <SuBarGroup>
        <SuBarButton symbol="squares-four" text="Press Game Select" enabled={atari.poweredOn} onclick={() => atari.pressButton(switches.select)} />
        <SuBarButton symbol="flag-checkered" text="Press Game Reset" enabled={atari.poweredOn} onclick={() => atari.pressButton(switches.reset)} />
    </SuBarGroup>
    <div class="@max-[362px]:hidden">
        <SuBarGroup>
            <SuBarButton symbol="download-simple" text="Take Snapshot" enabled={atari.canTakeSnapshot} onclick={() => actions.takeSnapshot()} />
            <SuBarButton symbol="upload-simple" text="Restore Latest Snapshot" enabled={atari.canRestoreSnapshot} onclick={() => atari.restoreLatestSnapshot()} />
        </SuBarGroup>
    </div>
    <div class="flex gap-1">
        <div class="@max-[298px]:hidden">
            <SuBarGroup>
                <SuBarButton symbol={actions.fullscreen ? 'corners-in' : 'corners-out'} text="Full Screen" right onclick={() => actions.toggleFullscreen()} />
            </SuBarGroup>
        </div>
        <SuBarGroup>
            <SuBarButton symbol={atari.paused && atari.poweredOn ? 'play-circle' : 'pause-circle'} text={atari.paused && atari.poweredOn ? 'Run' : 'Pause'} right
                         enabled={atari.poweredOn} onclick={() => atari.runOrPause()} />
        </SuBarGroup>
        <SuBarGroup>
            <SuBarButton symbol="arrows-clockwise" text="Reset" right enabled={atari.poweredOn} onclick={() => atari.hardReset()} />
            <SuBarButton symbol="power" text={atari.poweredOn ? 'Power Off' : 'Power On'} right onclick={() => atari.powerOnOrOff()} />
        </SuBarGroup>
    </div>
</div>
