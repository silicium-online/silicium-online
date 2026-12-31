<script lang="ts">
    import SuBarGroup from '../sulfur/SuBarGroup.svelte';
    import SuBarButton from '../sulfur/SuBarButton.svelte';
    import { models } from './models';
    import { portIcon, portItems } from '../emulator/ports';
    import { useAmiga } from './context';

    const { amiga, actions } = useAmiga();
    const modelItems = $derived(models.map(({ name }, i) => ({ text: name, checked: amiga.model === i, action: () => actions.powerOnModel(i) })));
</script>

<!-- The most frequent actions come first. On a phone, the row is too narrow for all buttons. The menus offer the same. -->
<div class="flex items-center justify-between gap-1">
    <div class="flex gap-1">
        <SuBarGroup>
            <SuBarButton symbol={amiga.paused && amiga.poweredOn ? 'play-circle' : 'pause-circle'} text={amiga.paused && amiga.poweredOn ? 'Run' : 'Pause'}
                         enabled={amiga.poweredOn} onclick={() => amiga.runOrPause()} />
        </SuBarGroup>
        <SuBarGroup>
            <SuBarButton symbol="arrows-clockwise" text="Reset" enabled={amiga.poweredOn} onclick={() => amiga.hardReset()} />
            <SuBarButton symbol="power" text={amiga.poweredOn ? 'Power Off' : 'Power On'} onclick={() => amiga.powerOnOrOff()} />
            <div class="@max-[404px]:hidden small:@max-[424px]:hidden">
                <SuBarButton symbol="desktop-tower" text="Power On As" enabled={amiga.loaded && !amiga.starting && !amiga.busy && !amiga.saving} items={modelItems} />
            </div>
        </SuBarGroup>
    </div>
    <div class="@max-[301px]:hidden small:@max-[316px]:hidden">
        <SuBarGroup>
            <SuBarButton symbol="download-simple" text="Take Snapshot" enabled={amiga.canTakeSnapshot} onclick={() => actions.takeSnapshot()} />
            <SuBarButton symbol="upload-simple" text="Restore Latest Snapshot" enabled={amiga.canRestoreSnapshot} onclick={() => amiga.restoreLatestSnapshot()} />
        </SuBarGroup>
    </div>
    <div class="flex gap-1">
        <SuBarGroup>
            <SuBarButton symbol={portIcon(amiga, 0)} text="Control Port 1" items={portItems(amiga, 0)} />
            <SuBarButton symbol={portIcon(amiga, 1)} text="Control Port 2" items={portItems(amiga, 1)} />
        </SuBarGroup>
        <SuBarGroup>
            <SuBarButton symbol="keyboard" text="Virtual Keyboard" checked={actions.showKeyboard} onclick={() => actions.toggleKeyboard()} />
        </SuBarGroup>
    </div>
    <div class="flex gap-1">
        <div class="@max-[373px]:hidden small:@max-[392px]:hidden">
            <SuBarGroup>
                <SuBarButton symbol="terminal-window" text="RetroShell" right enabled={amiga.loaded && !amiga.starting} checked={amiga.shell.isOpen} onclick={() => actions.toggleShell()} />
            </SuBarGroup>
        </div>
        <div class="@max-[235px]:hidden small:@max-[247px]:hidden">
            <SuBarGroup>
                <SuBarButton symbol="sliders-horizontal" text="Machine Settings" right enabled={amiga.loaded && !amiga.starting} onclick={() => actions.showSettings = true} />
            </SuBarGroup>
        </div>
        <div class="@max-[337px]:hidden small:@max-[354px]:hidden">
            <SuBarGroup>
                <SuBarButton symbol={actions.fullscreen ? 'corners-in' : 'corners-out'} text="Full Screen" right onclick={() => actions.toggleFullscreen()} />
            </SuBarGroup>
        </div>
    </div>
</div>
