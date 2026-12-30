<script lang="ts">
    import SuBarGroup from '../sulfur/SuBarGroup.svelte';
    import SuBarButton from '../sulfur/SuBarButton.svelte';
    import type { Icon } from '../sulfur/icons';
    import { layout } from '../layout.svelte';
    import type { Device } from './amiga.svelte';
    import { useAmiga } from './context';

    const { amiga, actions } = useAmiga();

    const devices: { device: Device, name: string, icon: Icon }[] = [
        { device: 'none', name: 'None', icon: 'prohibit' },
        { device: 'mouse', name: 'Mouse', icon: 'mouse-simple' },
        { device: 'keys', name: 'Cursor Keys and Space Bar', icon: 'joystick' },
        { device: 'touch', name: 'On-Screen Joystick', icon: 'hand-tap' }
    ];
    const deviceItems = (port: 0 | 1) => devices.map(({ device, name, icon }) =>
        ({ text: name, icon, checked: amiga.ports[port] === device, action: () => amiga.connect(port, device) }));
    const deviceIcon = (port: 0 | 1) => devices.find((d) => d.device === amiga.ports[port])!.icon;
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
        <SuBarGroup><SuBarButton symbol="gear" text="Settings" enabled={amiga.loaded && !amiga.starting} onclick={() => actions.showSettings = true} /></SuBarGroup>
        <!-- On a phone, the row is too narrow for all buttons. The menus offer the same. -->
        <div class="@max-[360px]:hidden"><SuBarGroup><SuBarButton symbol="folder-open" text="Insert Disk" onclick={() => actions.chooseDisk(0)} /></SuBarGroup></div>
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
            <SuBarButton symbol="download-simple" text="Take Snapshot" enabled={amiga.canTakeSnapshot} onclick={() => actions.takeSnapshot()} />
            <SuBarButton symbol="upload-simple" text="Restore Latest Snapshot" enabled={amiga.canRestoreSnapshot} onclick={() => amiga.restoreLatestSnapshot()} />
        </SuBarGroup>
    </div>
    <div class="flex gap-1">
        <div class="@max-[410px]:hidden">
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
