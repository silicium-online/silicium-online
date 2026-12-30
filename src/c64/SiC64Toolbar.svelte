<script lang="ts">
    import SuBarGroup from '../sulfur/SuBarGroup.svelte';
    import SuBarButton from '../sulfur/SuBarButton.svelte';
    import type { Icon } from '../sulfur/icons';
    import { layout } from '../layout.svelte';
    import type { Device } from './c64.svelte';
    import { useC64 } from './context';

    const { c64, actions } = useC64();

    const devices: { device: Device, name: string, icon: Icon }[] = [
        { device: 'none', name: 'None', icon: 'prohibit' },
        { device: 'mouse', name: 'Mouse', icon: 'mouse-simple' },
        { device: 'keys', name: 'Cursor Keys and Space Bar', icon: 'joystick' },
        { device: 'touch', name: 'On-Screen Joystick', icon: 'hand-tap' }
    ];
    const deviceItems = (port: 0 | 1) => devices.map(({ device, name, icon }) =>
        ({ text: name, icon, checked: c64.ports[port] === device, action: () => c64.connect(port, device) }));
    const deviceIcon = (port: 0 | 1) => devices.find((d) => d.device === c64.ports[port])!.icon;
</script>

<div class="flex items-center justify-between">
    <div class="flex gap-1">
        <SuBarGroup>
            {#if layout.isPhone}
                <SuBarButton symbol="house" text="Back to the Hub" onclick={() => layout.showHub()} />
            {:else}
                <SuBarButton symbol="sidebar-simple" text="Sidebar" onclick={() => layout.toggleSidebar()} />
            {/if}
        </SuBarGroup>
        <SuBarGroup><SuBarButton symbol="gear" text="Settings" enabled={c64.loaded && !c64.starting} onclick={() => actions.showSettings = true} /></SuBarGroup>
        <!-- On a phone, the row is too narrow for all buttons. The menus offer the same. -->
        <div class="@max-[360px]:hidden"><SuBarGroup><SuBarButton symbol="folder-open" text="Insert Medium" onclick={() => actions.choose()} /></SuBarGroup></div>
    </div>
    <SuBarGroup>
        <SuBarButton symbol={deviceIcon(0)} text="Control Port 1" items={deviceItems(0)} />
        <SuBarButton symbol={deviceIcon(1)} text="Control Port 2" items={deviceItems(1)} />
    </SuBarGroup>
    <SuBarGroup>
        <SuBarButton symbol="keyboard" text="Virtual Keyboard" checked={actions.showKeyboard} onclick={() => actions.showKeyboard = !actions.showKeyboard} />
    </SuBarGroup>
    <div class="@max-[320px]:hidden">
        <SuBarGroup>
            <SuBarButton symbol="download-simple" text="Take Snapshot" enabled={c64.canTakeSnapshot} onclick={() => actions.takeSnapshot()} />
            <SuBarButton symbol="upload-simple" text="Restore Latest Snapshot" enabled={c64.canRestoreSnapshot} onclick={() => c64.restoreLatestSnapshot()} />
        </SuBarGroup>
    </div>
    <div class="flex gap-1">
        <div class="@max-[410px]:hidden">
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
