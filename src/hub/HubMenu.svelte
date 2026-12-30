<script lang="ts">
    import SuMenuBar from '../sulfur/SuMenuBar.svelte';
    import { separator } from '../sulfur/menu';
    import { layout } from '../layout.svelte';
    import { library } from './library.svelte';
    import { actions } from './HubActions.svelte';
    import { machineItems, snapshotItems } from './menus';

    const visit = (url: string) => window.open(url, '_blank', 'noopener');

    const snapshot = $derived(library.currentSnapshot);

    const menus = $derived([
        { title: 'Hub', items: [
            { text: 'About Silicium Online', action: () => actions.showAbout = true },
            separator,
            { text: 'Settings...', action: () => actions.showSettings = true }
        ] },
        { title: 'File', items: [
            { text: 'New Virtual Machine...', action: () => actions.createMachine() },
            { text: 'New from File...', action: () => actions.chooseMedia() },
            separator,
            { text: 'Import...', action: () => actions.chooseMachines() }
        ] },
        { title: 'Machine', items: machineItems(snapshot ? undefined : library.current) },
        { title: 'Snapshot', items: snapshotItems(library.current, snapshot) },
        { title: 'View', items: [
            { text: 'Toolbar', checked: actions.showToolbar, action: () => actions.showToolbar = !actions.showToolbar },
            { text: 'Sidebar', checked: layout.showSidebar, action: () => layout.toggleSidebar() },
            { text: 'Status Bar', checked: actions.showStatusBar, action: () => actions.toggleStatusBar() },
            separator,
            { text: 'Info', checked: actions.showInfo, enabled: actions.canShowInfo, action: () => actions.showInfo = !actions.showInfo },
            separator,
            { text: snapshot ? 'Previous Snapshot' : 'Previous Machine', enabled: !!library.neighbor(-1), action: () => library.step(-1) },
            { text: snapshot ? 'Next Snapshot' : 'Next Machine', enabled: !!library.neighbor(1), action: () => library.step(1) },
            separator,
            { text: 'Full Screen', action: () => actions.toggleFullscreen() }
        ] },
        { title: 'Help', items: [
            { text: 'Silicium Website', action: () => visit('https://dirkwhoffmann.github.io/Silicium') },
            { text: 'Report an Issue', action: () => visit('https://github.com/silicium-online/silicium-online/issues') },
            separator,
            { text: 'Impressum', action: () => actions.showImpressum = true }
        ] }
    ]);
</script>

<SuMenuBar {menus} />
