<script lang="ts">
    import SuBarGroup from '../sulfur/SuBarGroup.svelte';
    import SuBarButton from '../sulfur/SuBarButton.svelte';
    import SuBarSpacer from '../sulfur/SuBarSpacer.svelte';
    import { models } from './models';
    import { layout } from '../layout.svelte';
    import { portIcon, portItems } from '../emulator/ports';
    import { useAmiga } from './context';

    const { amiga, actions } = useAmiga();
    const modelItems = $derived(models.map(({ name }, i) => ({ text: name, checked: amiga.model === i, action: () => actions.powerOnModel(i) })));
</script>

<!-- The most frequent actions come first. On a phone, the row is too narrow for all buttons. The menus offer the same.
     Small icons are packed to the left, except for RetroShell and the settings. -->
<div class="small:gap-0 flex items-center justify-between gap-1">
    <div class="small:gap-0 flex gap-1">
        <SuBarGroup>
            <SuBarButton symbol={amiga.paused && amiga.poweredOn ? 'play-circle' : 'pause-circle'} text={amiga.paused && amiga.poweredOn ? 'Run' : 'Pause'}
                         enabled={amiga.poweredOn} onclick={() => amiga.runOrPause()} />
            <SuBarButton symbol="arrows-clockwise" text="Reset" enabled={amiga.poweredOn} onclick={() => amiga.hardReset()} />
            <SuBarButton symbol="power" text={amiga.poweredOn ? 'Power Off' : 'Power On'} onclick={() => amiga.powerOnOrOff()} />
            <div class="large:@max-[372px]:hidden small:@max-[334px]:hidden">
                <SuBarButton symbol="desktop-tower" text="Power On As" enabled={amiga.loaded && !amiga.starting && !amiga.busy && !amiga.saving} items={modelItems} />
            </div>
        </SuBarGroup>
    </div>
    <div class="large:@max-[310px]:hidden small:@max-[278px]:hidden flex">
        <SuBarSpacer />
        <SuBarGroup>
            <SuBarButton symbol="download-simple" text="Take Snapshot" enabled={amiga.canTakeSnapshot} onclick={() => actions.takeSnapshot()} />
            <SuBarButton symbol="upload-simple" text="Restore Latest Snapshot" enabled={amiga.canRestoreSnapshot} onclick={() => amiga.restoreLatestSnapshot()} />
        </SuBarGroup>
    </div>
    <div class="small:gap-0 flex gap-1">
        <SuBarSpacer />
        <SuBarGroup>
            <SuBarButton symbol={portIcon(amiga, 0)} text="Control Port 1" items={portItems(amiga, 0)} />
            <SuBarButton symbol={portIcon(amiga, 1)} text="Control Port 2" items={portItems(amiga, 1)} />
        </SuBarGroup>
        <SuBarGroup>
            <SuBarButton symbol="keyboard" text="Virtual Keyboard" checked={actions.showKeyboard} onclick={() => actions.toggleKeyboard()} />
        </SuBarGroup>
    </div>
    <div class="small:mx-auto large:@max-[244px]:hidden small:@max-[209px]:hidden">
        <SuBarGroup>
            {#if !layout.isPhone}
                <div class="large:@max-[403px]:hidden small:@max-[362px]:hidden">
                    <SuBarButton symbol="bug" text="Inspector" right enabled={amiga.loaded} checked={actions.showInspector} onclick={() => actions.showInspector = !actions.showInspector} />
                </div>
            {/if}
            <div class="large:@max-[341px]:hidden small:@max-[306px]:hidden"><SuBarButton symbol="terminal-window" text="RetroShell" right enabled={amiga.loaded && !amiga.starting} checked={amiga.shell.isOpen} onclick={() => actions.toggleShell()} /></div>
            <SuBarButton symbol="sliders-horizontal" text="Machine Settings" right enabled={amiga.loaded && !amiga.starting} onclick={() => actions.showSettings = true} />
        </SuBarGroup>
    </div>
    <!-- Large buttons are distributed evenly, with space on the right, too -->
    <div class="small:hidden"></div>
</div>
