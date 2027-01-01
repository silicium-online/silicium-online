<script lang="ts">
    import SuMenuBar from '../sulfur/SuMenuBar.svelte';
    import { separator, type MenuItem } from '../sulfur/menu';
    import { layout } from '../layout.svelte';
    import { portMenu } from '../emulator/ports';
    import { useAmiga } from './context';

    const { amiga, actions } = useAmiga();

    const on = $derived(amiga.poweredOn);

    // The disks that belong to the machine
    const included = (nr: number): MenuItem[] => amiga.media.length === 0 ? [] :
        [separator, ...amiga.media.map((disk) => ({ text: disk.name, action: () => actions.insertMedium(nr, disk) }))];

    function driveMenu(nr: number): MenuItem[] {
        const drive = amiga.drives[nr];
        return [
            { text: 'Insert...', action: () => actions.chooseDisk(nr) },
            ...included(nr),
            separator,
            { text: 'Eject', enabled: drive.hasDisk, action: () => actions.ejectDisk(nr) },
            { text: 'Export...', enabled: drive.hasDisk, action: () => amiga.exportDisk(nr) },
            separator,
            { text: 'Write Protected', enabled: drive.hasDisk, checked: drive.protected, action: () => amiga.toggleWriteProtection(nr) }
        ];
    }

    const menus = $derived([
        { title: 'Machine', items: [
            { text: 'About', action: () => actions.showAbout = true },
            separator,
            { text: 'Settings...', enabled: amiga.loaded && !amiga.starting, action: () => actions.showSettings = true },
            separator,
            { text: 'Back to the Hub', action: () => layout.showHub() }
        ] },
        { title: 'Edit', items: [
            { text: 'Capture Mouse', enabled: on && amiga.ports.includes('mouse'), action: () => amiga.captureMouse() },
            separator,
            { text: amiga.paused ? 'Run' : 'Pause', enabled: on, action: () => amiga.runOrPause() },
            { text: 'Hard Reset', enabled: on, action: () => amiga.hardReset() },
            { text: 'Soft Reset', enabled: on, action: () => amiga.softReset() },
            { text: on ? 'Power Off' : 'Power On', action: () => amiga.powerOnOrOff() },
            separator,
            { text: 'Toggle Warp Mode', enabled: on && !amiga.paused, action: () => amiga.toggleWarp() },
            separator,
            { text: 'Take Snapshot', enabled: amiga.canTakeSnapshot, action: () => actions.takeSnapshot() },
            { text: 'Restore Latest Snapshot', enabled: amiga.canRestoreSnapshot, action: () => amiga.restoreLatestSnapshot() }
        ] },
        { title: 'View', items: [
            { text: 'Toolbar', checked: actions.showToolbar, action: () => actions.showToolbar = !actions.showToolbar },
            { text: 'Sidebar', enabled: !layout.isPhone, checked: layout.showSidebar, action: () => layout.toggleSidebar() },
            { text: 'Status Bar', checked: actions.showStatusBar, action: () => actions.toggleStatusBar() },
            separator,
            { text: 'RetroShell', enabled: amiga.loaded && !amiga.starting, checked: amiga.shell.isOpen, action: () => actions.toggleShell() },
            { text: 'Inspector', enabled: amiga.loaded && !layout.isPhone, checked: actions.showInspector, action: () => actions.showInspector = !actions.showInspector },
            separator,
            { text: 'Full Screen', checked: actions.fullscreen, action: () => actions.toggleFullscreen() }
        ] },
        ...amiga.drives.flatMap((drive, nr) => drive.connected ? [{ title: `Df${nr}`, items: driveMenu(nr) }] : []),
        portMenu(amiga),
        { title: 'Keyboard', items: [
            { text: 'Virtual Keyboard', checked: actions.showKeyboard, action: () => actions.toggleKeyboard() },
            separator,
            { text: 'Reset Keyboard Handler', enabled: on, action: () => amiga.resetKeyboard() }
        ] }
    ]);
</script>

<SuMenuBar {menus} />
