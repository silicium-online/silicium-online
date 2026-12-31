<script lang="ts">
    import SuBarGroup from '../sulfur/SuBarGroup.svelte';
    import SuBarButton from '../sulfur/SuBarButton.svelte';
    import { portIcon, portItems } from '../emulator/ports';
    import { useC64 } from './context';

    const { c64, actions } = useC64();
</script>

<div class="flex items-center justify-between">
    <div class="flex gap-1">
        <SuBarGroup><SuBarButton symbol="sliders-horizontal" text="Machine Settings" enabled={c64.loaded && !c64.starting} onclick={() => actions.showSettings = true} /></SuBarGroup>
        <!-- On a phone, the row is too narrow for all buttons. The menus offer the same. -->
        <div class="@max-[334px]:hidden"><SuBarGroup><SuBarButton symbol="folder-open" text="Insert Medium" onclick={() => actions.choose()} /></SuBarGroup></div>
        <div class="@max-[408px]:hidden"><SuBarGroup><SuBarButton symbol="terminal-window" text="RetroShell" enabled={c64.loaded && !c64.starting} checked={c64.shell.isOpen} onclick={() => actions.toggleShell()} /></SuBarGroup></div>
    </div>
    <SuBarGroup>
        <SuBarButton symbol={portIcon(c64, 0)} text="Control Port 1" items={portItems(c64, 0)} />
        <SuBarButton symbol={portIcon(c64, 1)} text="Control Port 2" items={portItems(c64, 1)} />
    </SuBarGroup>
    <SuBarGroup>
        <SuBarButton symbol="keyboard" text="Virtual Keyboard" checked={actions.showKeyboard} onclick={() => actions.toggleKeyboard()} />
    </SuBarGroup>
    <div class="@max-[298px]:hidden">
        <SuBarGroup>
            <SuBarButton symbol="download-simple" text="Take Snapshot" enabled={c64.canTakeSnapshot} onclick={() => actions.takeSnapshot()} />
            <SuBarButton symbol="upload-simple" text="Restore Latest Snapshot" enabled={c64.canRestoreSnapshot} onclick={() => c64.restoreLatestSnapshot()} />
        </SuBarGroup>
    </div>
    <div class="flex gap-1">
        <div class="@max-[370px]:hidden">
            <SuBarGroup>
                <SuBarButton symbol={actions.fullscreen ? 'corners-in' : 'corners-out'} text="Full Screen" right onclick={() => actions.toggleFullscreen()} />
            </SuBarGroup>
        </div>
        <SuBarGroup>
            <SuBarButton symbol={c64.paused && c64.poweredOn ? 'play-circle' : 'pause-circle'} text={c64.paused && c64.poweredOn ? 'Run' : 'Pause'} right
                         enabled={c64.poweredOn} onclick={() => c64.runOrPause()} />
        </SuBarGroup>
        <SuBarGroup>
            <SuBarButton symbol="arrows-clockwise" text="Reset" right enabled={c64.poweredOn} onclick={() => c64.hardReset()} />
            <SuBarButton symbol="power" text={c64.poweredOn ? 'Power Off' : 'Power On'} right onclick={() => c64.powerOnOrOff()} />
        </SuBarGroup>
    </div>
</div>
