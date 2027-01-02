import { separator, type MenuItem } from '../sulfur/menu';
import { running } from '../running.svelte';
import { isWritable, library, type Machine } from './library.svelte';
import type { Snapshot } from './rvm';
import { actions } from './HubActions.svelte';

// The actions of a single machine. They are shared by the menu bar and the context menu.
export function machineItems(machine: Machine | undefined): MenuItem[] {

    const own = !!machine && !machine.isShowcase;
    const usable = !!machine && !machine.damage;
    return [
        { text: running.is(machine) ? 'Resume' : 'Start', enabled: usable && !running.isShown(machine), action: () => actions.start(machine) },
        { text: 'Power Off', enabled: running.canPowerOff(machine), action: () => running.powerOff(machine!) },
        { text: 'Open in New Tab', enabled: usable && !running.is(machine), action: () => actions.openInNewTab(machine!) },
        separator,
        { text: 'Rename', enabled: !!machine && isWritable(machine), action: () => actions.rename(machine!) },
        { text: 'Clone', enabled: usable, action: () => library.clone(machine!) },
        { text: 'Export...', enabled: !!machine, action: () => actions.export(machine!) },
        { text: 'Embed...', enabled: usable, action: () => actions.embedding = machine! },
        separator,
        { text: 'Delete...', enabled: own, action: () => actions.deleting = machine! }
    ];
}

// The actions of a single snapshot
export function snapshotItems(machine: Machine | undefined, snapshot: Snapshot | undefined): MenuItem[] {

    const writable = !!machine && !!snapshot && isWritable(machine);
    return [
        { text: 'Restore', enabled: !!machine && !!snapshot, action: () => actions.start(machine, snapshot) },
        { text: 'Open in New Tab', enabled: !!machine && !!snapshot && !running.is(machine), action: () => actions.openInNewTab(machine!, snapshot) },
        separator,
        { text: 'Rename', enabled: writable, action: () => actions.rename(machine!, snapshot) },
        separator,
        { text: 'Delete...', enabled: writable, action: () => actions.deletingSnapshot = { machine: machine!, snapshot: snapshot! } }
    ];
}
