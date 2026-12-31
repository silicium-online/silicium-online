<script lang="ts">
    import SuBarGroup from '../sulfur/SuBarGroup.svelte';
    import SuBarButton from '../sulfur/SuBarButton.svelte';
    import { models } from './models';
    import { portIcon, portItems } from '../emulator/ports';
    import { useC64 } from './context';

    const { c64, actions } = useC64();
    const modelItems = $derived(models.map((model) => ({ text: model.name, checked: [model.pal, model.ntsc].some((nr) => nr === c64.model), action: () => actions.powerOnModel(model) })));
</script>

<!-- The most frequent actions come first. On a phone, the row is too narrow for all buttons. The menus offer the same. -->
<div class="flex items-center justify-between gap-1">
    <div class="flex gap-1">
        <SuBarGroup>
            <SuBarButton symbol={c64.paused && c64.poweredOn ? 'play-circle' : 'pause-circle'} text={c64.paused && c64.poweredOn ? 'Run' : 'Pause'}
                         enabled={c64.poweredOn} onclick={() => c64.runOrPause()} />
        </SuBarGroup>
        <SuBarGroup>
            <SuBarButton symbol="arrows-clockwise" text="Reset" enabled={c64.poweredOn} onclick={() => c64.hardReset()} />
            <SuBarButton symbol="power" text={c64.poweredOn ? 'Power Off' : 'Power On'} onclick={() => c64.powerOnOrOff()} />
            <div class="@max-[404px]:hidden small:@max-[424px]:hidden">
                <SuBarButton symbol="desktop-tower" text="Power On As" enabled={c64.loaded && !c64.starting && !c64.busy && !c64.saving} items={modelItems} />
            </div>
        </SuBarGroup>
    </div>
    <div class="@max-[301px]:hidden small:@max-[316px]:hidden">
        <SuBarGroup>
            <SuBarButton symbol="download-simple" text="Take Snapshot" enabled={c64.canTakeSnapshot} onclick={() => actions.takeSnapshot()} />
            <SuBarButton symbol="upload-simple" text="Restore Latest Snapshot" enabled={c64.canRestoreSnapshot} onclick={() => c64.restoreLatestSnapshot()} />
        </SuBarGroup>
    </div>
    <div class="flex gap-1">
        <SuBarGroup>
            <SuBarButton symbol={portIcon(c64, 0)} text="Control Port 1" items={portItems(c64, 0)} />
            <SuBarButton symbol={portIcon(c64, 1)} text="Control Port 2" items={portItems(c64, 1)} />
        </SuBarGroup>
        <SuBarGroup>
            <SuBarButton symbol="keyboard" text="Virtual Keyboard" checked={actions.showKeyboard} onclick={() => actions.toggleKeyboard()} />
        </SuBarGroup>
    </div>
    <div class="flex gap-1">
        <div class="@max-[373px]:hidden small:@max-[392px]:hidden">
            <SuBarGroup>
                <SuBarButton symbol="terminal-window" text="RetroShell" right enabled={c64.loaded && !c64.starting} checked={c64.shell.isOpen} onclick={() => actions.toggleShell()} />
            </SuBarGroup>
        </div>
        <div class="@max-[235px]:hidden small:@max-[247px]:hidden">
            <SuBarGroup>
                <SuBarButton symbol="sliders-horizontal" text="Machine Settings" right enabled={c64.loaded && !c64.starting} onclick={() => actions.showSettings = true} />
            </SuBarGroup>
        </div>
        <div class="@max-[337px]:hidden small:@max-[354px]:hidden">
            <SuBarGroup>
                <SuBarButton symbol={actions.fullscreen ? 'corners-in' : 'corners-out'} text="Full Screen" right onclick={() => actions.toggleFullscreen()} />
            </SuBarGroup>
        </div>
    </div>
</div>
