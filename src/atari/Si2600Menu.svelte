<script lang="ts">
    import SuMenuBar from '../sulfur/SuMenuBar.svelte';
    import { separator, type MenuItem } from '../sulfur/menu';
    import { layout } from '../layout.svelte';
    import { portMenu } from '../emulator/ports';
    import { controllers } from './atari.svelte';
    import { switches } from './keys';
    import { useAtari } from './context';

    const { atari, actions } = useAtari();

    const on = $derived(atari.poweredOn);
    const ready = $derived(atari.loaded && !atari.starting);

    // The controllers that can be connected to the console
    function controllerMenu(port: 0 | 1): MenuItem[] {
        const item = (text: string, controller: number): MenuItem => ({
            text, enabled: ready, checked: atari.config[`PORT.DEVICE:${port}`] === controller, action: () => atari.connectController(port, controller)
        });
        return [
            { text: `Control Port ${port + 1}`, enabled: false },
            { text: 'Match the Game', enabled: ready, checked: !!atari.config[`PORT.AUTO_DETECT:${port}`], action: () => atari.connectController(port) },
            item('None', controllers.none),
            item('Joystick', controllers.joystick),
            item('Paddles', controllers.paddles),
            item('Keypad', controllers.keypad)
        ];
    }

    const menus = $derived([
        { title: 'Machine', items: [
            { text: 'About', action: () => actions.showAbout = true },
            separator,
            { text: 'Settings...', enabled: ready, action: () => actions.showSettings = true },
            separator,
            { text: 'Back to the Hub', action: () => layout.showHub() }
        ] },
        { title: 'Edit', items: [
            { text: 'Capture Mouse', enabled: on && atari.ports.includes('mouse'), action: () => atari.captureMouse() },
            separator,
            { text: atari.paused ? 'Run' : 'Pause', enabled: on, action: () => atari.runOrPause() },
            { text: 'Hard Reset', enabled: on, action: () => atari.hardReset() },
            { text: 'Soft Reset', enabled: on, action: () => atari.softReset() },
            { text: on ? 'Power Off' : 'Power On', action: () => atari.powerOnOrOff() },
            separator,
            { text: 'Toggle Warp Mode', enabled: on && !atari.paused, action: () => atari.toggleWarp() },
            separator,
            { text: 'Take Snapshot', enabled: atari.canTakeSnapshot, action: () => actions.takeSnapshot() },
            { text: 'Restore Latest Snapshot', enabled: atari.canRestoreSnapshot, action: () => atari.restoreLatestSnapshot() }
        ] },
        { title: 'View', items: [
            { text: 'Toolbar', checked: actions.showToolbar, action: () => actions.showToolbar = !actions.showToolbar },
            { text: 'Sidebar', enabled: !layout.isPhone, checked: layout.showSidebar, action: () => layout.toggleSidebar() },
            { text: 'Status Bar', checked: actions.showStatusBar, action: () => actions.toggleStatusBar() },
            separator,
            { text: 'RetroShell', enabled: atari.loaded && !atari.starting, checked: atari.shell.isOpen, action: () => atari.toggleShell() },
            { text: 'Inspector', enabled: atari.loaded && !layout.isPhone, checked: actions.showInspector, action: () => actions.showInspector = !actions.showInspector },
            separator,
            { text: 'Full Screen', checked: actions.fullscreen, action: () => actions.toggleFullscreen() }
        ] },
        { title: 'Console', items: [
            { text: 'Press Game Select', enabled: on, action: () => atari.pressButton(switches.select) },
            { text: 'Press Game Reset', enabled: on, action: () => atari.pressButton(switches.reset) },
            separator,
            { text: 'Black and White', enabled: ready, checked: atari.blackWhite, action: () => atari.toggleSwitch(switches.color) },
            { text: 'Left Player: Easy (B)', enabled: ready, checked: atari.easyA, action: () => atari.toggleSwitch(switches.difficultyA) },
            { text: 'Right Player: Easy (B)', enabled: ready, checked: atari.easyB, action: () => atari.toggleSwitch(switches.difficultyB) }
        ] },
        { title: 'Cartridge', items: [
            { text: 'Attach Cartridge...', action: () => actions.choose() },
            ...actions.included.length > 0 ? [separator] : [],
            ...actions.included.map((medium) => ({ text: medium.name, action: () => actions.insert(medium) })),
            separator,
            { text: 'Detach Cartridge', enabled: atari.cartridge.inserted, action: () => atari.detachCartridge() }
        ] },
        { title: 'Controllers', items: [
            ...controllerMenu(0),
            separator,
            ...controllerMenu(1),
            separator,
            { text: 'Auto-fire', enabled: ready, checked: !!atari.config['AUTOFIRE.ENABLE'], action: () => atari.setOption('AUTOFIRE.ENABLE', atari.config['AUTOFIRE.ENABLE'] ? 0 : 1) }
        ] },
        portMenu(atari)
    ]);
</script>

<SuMenuBar {menus} />
