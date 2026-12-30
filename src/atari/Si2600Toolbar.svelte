<script lang="ts">
    import SuBarGroup from '../sulfur/SuBarGroup.svelte';
    import SuBarButton from '../sulfur/SuBarButton.svelte';
    import type { Icon } from '../sulfur/icons';
    import { layout } from '../layout.svelte';
    import type { Input } from './atari.svelte';
    import { switches } from './keys';
    import { useAtari } from './context';

    const { atari, actions } = useAtari();

    const inputs: { input: Input, name: string, icon: Icon }[] = [
        { input: 'none', name: 'None', icon: 'prohibit' },
        { input: 'mouse', name: 'Mouse', icon: 'mouse-simple' },
        { input: 'keys', name: 'Cursor Keys and Space Bar', icon: 'joystick' },
        { input: 'touch', name: 'On-Screen Joystick', icon: 'hand-tap' }
    ];
    const inputItems = (port: 0 | 1) => inputs.map(({ input, name, icon }) =>
        ({ text: name, icon, checked: atari.ports[port] === input, action: () => atari.connect(port, input) }));
    const inputIcon = (port: 0 | 1) => inputs.find(({ input }) => input === atari.ports[port])!.icon;
</script>

<!-- On a small phone, the row is too narrow for all buttons. The menus offer the same. -->
<div class="flex items-center justify-between">
    <div class="flex gap-1">
        <SuBarGroup>
            {#if layout.isPhone}
                <SuBarButton symbol="house" text="Back to the Hub" onclick={() => layout.showHub()} />
            {:else}
                <SuBarButton symbol="sidebar-simple" text="Sidebar" onclick={() => layout.toggleSidebar()} />
            {/if}
        </SuBarGroup>
        <SuBarGroup><SuBarButton symbol="gear" text="Settings" enabled={atari.loaded && !atari.starting} onclick={() => actions.showSettings = true} /></SuBarGroup>
        <div class="@max-[440px]:hidden"><SuBarGroup><SuBarButton symbol="folder-open" text="Attach Cartridge" onclick={() => actions.choose()} /></SuBarGroup></div>
    </div>
    <SuBarGroup>
        <SuBarButton symbol={inputIcon(0)} text="Control Port 1" items={inputItems(0)} />
        <SuBarButton symbol={inputIcon(1)} text="Control Port 2" items={inputItems(1)} />
    </SuBarGroup>
    <SuBarGroup>
        <SuBarButton symbol="list" text="Press Game Select" enabled={atari.poweredOn} onclick={() => atari.pressButton(switches.select)} />
        <SuBarButton symbol="flag-checkered" text="Press Game Reset" enabled={atari.poweredOn} onclick={() => atari.pressButton(switches.reset)} />
    </SuBarGroup>
    <div class="@max-[400px]:hidden">
        <SuBarGroup>
            <SuBarButton symbol="download-simple" text="Take Snapshot" enabled={atari.canTakeSnapshot} onclick={() => actions.takeSnapshot()} />
            <SuBarButton symbol="upload-simple" text="Restore Latest Snapshot" enabled={atari.canRestoreSnapshot} onclick={() => atari.restoreLatestSnapshot()} />
        </SuBarGroup>
    </div>
    <div class="flex gap-1">
        <div class="@max-[320px]:hidden">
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
