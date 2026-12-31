<script lang="ts">
    import SuBarGroup from '../sulfur/SuBarGroup.svelte';
    import SuBarButton from '../sulfur/SuBarButton.svelte';
    import { portIcon, portItems } from '../emulator/ports';
    import { useAmiga } from './context';

    const { amiga, actions } = useAmiga();
</script>

<div class="flex items-center justify-between">
    <div class="flex gap-1">
        <SuBarGroup><SuBarButton symbol="sliders-horizontal" text="Machine Settings" enabled={amiga.loaded && !amiga.starting} onclick={() => actions.showSettings = true} /></SuBarGroup>
        <!-- On a phone, the row is too narrow for all buttons. The menus offer the same. -->
        <div class="@max-[334px]:hidden"><SuBarGroup><SuBarButton symbol="folder-open" text="Insert Disk" onclick={() => actions.chooseDisk(0)} /></SuBarGroup></div>
        <div class="@max-[408px]:hidden"><SuBarGroup><SuBarButton symbol="terminal-window" text="RetroShell" enabled={amiga.loaded && !amiga.starting} checked={amiga.shell.isOpen} onclick={() => actions.toggleShell()} /></SuBarGroup></div>
    </div>
    <SuBarGroup>
        <SuBarButton symbol={portIcon(amiga, 0)} text="Control Port 1" items={portItems(amiga, 0)} />
        <SuBarButton symbol={portIcon(amiga, 1)} text="Control Port 2" items={portItems(amiga, 1)} />
    </SuBarGroup>
    <SuBarGroup>
        <SuBarButton symbol="keyboard" text="Virtual Keyboard" checked={actions.showKeyboard} onclick={() => actions.toggleKeyboard()} />
    </SuBarGroup>
    <div class="@max-[298px]:hidden">
        <SuBarGroup>
            <SuBarButton symbol="download-simple" text="Take Snapshot" enabled={amiga.canTakeSnapshot} onclick={() => actions.takeSnapshot()} />
            <SuBarButton symbol="upload-simple" text="Restore Latest Snapshot" enabled={amiga.canRestoreSnapshot} onclick={() => amiga.restoreLatestSnapshot()} />
        </SuBarGroup>
    </div>
    <div class="flex gap-1">
        <div class="@max-[370px]:hidden">
            <SuBarGroup>
                <SuBarButton symbol={actions.fullscreen ? 'corners-in' : 'corners-out'} text="Full Screen" right onclick={() => actions.toggleFullscreen()} />
            </SuBarGroup>
        </div>
        <SuBarGroup>
            <SuBarButton symbol={amiga.paused && amiga.poweredOn ? 'play-circle' : 'pause-circle'} text={amiga.paused && amiga.poweredOn ? 'Run' : 'Pause'} right
                         enabled={amiga.poweredOn} onclick={() => amiga.runOrPause()} />
        </SuBarGroup>
        <SuBarGroup>
            <SuBarButton symbol="arrows-clockwise" text="Reset" right enabled={amiga.poweredOn} onclick={() => amiga.hardReset()} />
            <SuBarButton symbol="power" text={amiga.poweredOn ? 'Power Off' : 'Power On'} right onclick={() => amiga.powerOnOrOff()} />
        </SuBarGroup>
    </div>
</div>
