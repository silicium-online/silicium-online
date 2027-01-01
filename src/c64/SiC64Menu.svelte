<script lang="ts">
    import SuMenuBar from '../sulfur/SuMenuBar.svelte';
    import { separator, type MenuItem } from '../sulfur/menu';
    import { layout } from '../layout.svelte';
    import { portMenu } from '../emulator/ports';
    import type { Target } from './c64.svelte';
    import { useC64 } from './context';

    const { c64, actions } = useC64();

    const on = $derived(c64.poweredOn);

    // The media that belong to the machine
    function included(target: Target): MenuItem[] {
        const media = actions.included(target);
        return media.length === 0 ? [] : [separator, ...media.map((medium) => ({ text: medium.name, action: () => actions.insert(target, medium) }))];
    }

    function driveMenu(nr: number): MenuItem[] {
        const drive = c64.drives[nr];
        const target: Target = nr ? 'drive9' : 'drive8';
        if (!drive.connected) return [{ text: 'Connect', enabled: c64.loaded && !c64.starting, action: () => actions.connectDrive(nr, true) }];
        return [
            { text: 'Disconnect', action: () => actions.connectDrive(nr, false) },
            separator,
            { text: 'Insert...', action: () => actions.choose(target) },
            ...included(target),
            separator,
            { text: 'Eject', enabled: drive.hasDisk, action: () => actions.ejectDisk(nr) },
            { text: 'Export...', enabled: drive.hasDisk, action: () => c64.exportDisk(nr) },
            separator,
            { text: 'Write Protected', enabled: drive.hasDisk, checked: drive.protected, action: () => c64.toggleWriteProtection(nr) }
        ];
    }

    const tapeMenu = $derived.by((): MenuItem[] => {
        const { connected, inserted, playing } = c64.tape;
        if (!connected) return [{ text: 'Connect', enabled: c64.loaded && !c64.starting, action: () => c64.connectDatasette(true) }];
        return [
            { text: 'Disconnect', action: () => c64.connectDatasette(false) },
            separator,
            { text: 'Insert Tape...', action: () => actions.choose('datasette') },
            ...included('datasette'),
            separator,
            { text: 'Eject Tape', enabled: inserted, action: () => c64.ejectTape() },
            { text: 'Rewind Tape', enabled: inserted, action: () => c64.rewindTape() },
            separator,
            { text: playing ? 'Press Stop Key' : 'Press Play On Tape', enabled: inserted, action: () => c64.playOrStopTape() }
        ];
    });

    const menus = $derived([
        { title: 'Machine', items: [
            { text: 'About', action: () => actions.showAbout = true },
            separator,
            { text: 'Settings...', enabled: c64.loaded && !c64.starting, action: () => actions.showSettings = true },
            separator,
            { text: 'Back to the Hub', action: () => layout.showHub() }
        ] },
        { title: 'Edit', items: [
            { text: 'Capture Mouse', enabled: on && c64.ports.includes('mouse'), action: () => c64.captureMouse() },
            separator,
            { text: c64.paused ? 'Run' : 'Pause', enabled: on, action: () => c64.runOrPause() },
            { text: 'Hard Reset', enabled: on, action: () => c64.hardReset() },
            { text: 'Soft Reset', enabled: on, action: () => c64.softReset() },
            { text: on ? 'Power Off' : 'Power On', action: () => c64.powerOnOrOff() },
            separator,
            { text: 'Toggle Warp Mode', enabled: on && !c64.paused, action: () => c64.toggleWarp() },
            separator,
            { text: 'Take Snapshot', enabled: c64.canTakeSnapshot, action: () => actions.takeSnapshot() },
            { text: 'Restore Latest Snapshot', enabled: c64.canRestoreSnapshot, action: () => c64.restoreLatestSnapshot() }
        ] },
        { title: 'View', items: [
            { text: 'Toolbar', checked: actions.showToolbar, action: () => actions.showToolbar = !actions.showToolbar },
            { text: 'Sidebar', enabled: !layout.isPhone, checked: layout.showSidebar, action: () => layout.toggleSidebar() },
            { text: 'Status Bar', checked: actions.showStatusBar, action: () => actions.toggleStatusBar() },
            separator,
            { text: 'RetroShell', enabled: c64.loaded && !c64.starting, checked: c64.shell.isOpen, action: () => actions.toggleShell() },
            { text: 'Inspector', enabled: c64.loaded && !layout.isPhone, checked: actions.showInspector, action: () => actions.showInspector = !actions.showInspector },
            separator,
            { text: 'Full Screen', checked: actions.fullscreen, action: () => actions.toggleFullscreen() }
        ] },
        { title: 'Drive 8', items: driveMenu(0) },
        { title: 'Drive 9', items: driveMenu(1) },
        { title: 'Datasette', items: tapeMenu },
        { title: 'Expansion', items: [
            { text: 'Attach Cartridge...', action: () => actions.choose('expansion') },
            ...included('expansion'),
            separator,
            { text: 'Detach Cartridge', enabled: c64.hasCartridge, action: () => c64.detachCartridge() }
        ] },
        portMenu(c64),
        { title: 'Keyboard', items: [
            { text: 'Virtual Keyboard', checked: actions.showKeyboard, action: () => actions.toggleKeyboard() },
            separator,
            { text: 'COMMODORE', enabled: on, action: () => c64.typeKeys('commodore') },
            { text: 'RUNSTOP', enabled: on, action: () => c64.typeKeys('runStop') },
            { text: 'RESTORE', enabled: on, action: () => c64.typeKeys('restore') },
            { text: 'RUNSTOP RESTORE', enabled: on, action: () => c64.typeKeys('runStop', 'restore') },
            separator,
            { text: 'Load Directory', enabled: on, action: () => c64.typeText('load "$",8:\n') },
            { text: 'List', enabled: on, action: () => c64.typeText('list:\n') },
            { text: 'Load First File', enabled: on, action: () => c64.typeText('load "*",8,1:\n') },
            { text: 'Run', enabled: on, action: () => c64.typeText('run:\n') },
            separator,
            { text: 'Reset Keyboard Matrix', enabled: on, action: () => c64.resetKeyboard() }
        ] }
    ]);
</script>

<SuMenuBar {menus} />
