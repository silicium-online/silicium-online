<script lang="ts">
    import SuMenuBar from '../sulfur/SuMenuBar.svelte';
    import { separator, type MenuItem } from '../sulfur/menu';
    import { amiga } from './amiga.svelte';
    import { actions } from './SiAmActions.svelte';

    const on = $derived(amiga.poweredOn);

    function driveMenu(nr: number): MenuItem[] {
        const drive = amiga.drives[nr];
        return [
            { text: 'Insert...', action: () => actions.chooseDisk(nr) },
            separator,
            { text: 'Eject', enabled: drive.hasDisk, action: () => actions.ejectDisk(nr) },
            { text: 'Export...', enabled: drive.hasDisk, action: () => amiga.exportDisk(nr) },
            separator,
            { text: 'Write Protected', enabled: drive.hasDisk, checked: drive.protected, action: () => amiga.toggleWriteProtection(nr) }
        ];
    }

    const menus = $derived([
        { title: 'Machine', items: [
            { text: 'About', action: () => actions.showAbout = true }
        ] },
        { title: 'Edit', items: [
            { text: 'Capture Mouse', enabled: on && amiga.ports.includes('mouse'), action: () => amiga.captureMouse() },
            separator,
            { text: amiga.paused ? 'Run' : 'Pause', enabled: on, action: () => amiga.runOrPause() },
            { text: 'Hard Reset', enabled: on, action: () => amiga.hardReset() },
            { text: 'Soft Reset', enabled: on, action: () => amiga.softReset() },
            { text: on ? 'Power Off' : 'Power On', action: () => amiga.powerOnOrOff() },
            separator,
            { text: 'Toggle Warp Mode', enabled: on && !amiga.paused, action: () => amiga.toggleWarp() }
        ] },
        { title: 'View', items: [
            { text: 'Toolbar', checked: actions.showToolbar, action: () => actions.showToolbar = !actions.showToolbar },
            { text: 'Status Bar', checked: actions.showStatusBar, action: () => actions.showStatusBar = !actions.showStatusBar },
            separator,
            { text: 'Full Screen', checked: actions.fullscreen, action: () => actions.toggleFullscreen() }
        ] },
        { title: 'Df0', items: driveMenu(0) },
        { title: 'Df1', items: driveMenu(1) },
        { title: 'Keyboard', items: [
            { text: 'Reset Keyboard Handler', enabled: on, action: () => amiga.releaseKeys() }
        ] }
    ]);
</script>

<SuMenuBar {menus} />
