import { separator, type MenuItem } from '../sulfur/menu';
import { isWritable, canStart, library, type Machine } from './library.svelte';
import { actions } from './HubActions.svelte';

// The actions of a single machine. They are shared by the menu bar and the context menu.
export function machineItems(machine: Machine | undefined): MenuItem[] {

    const own = !!machine && !machine.isShowcase;
    return [
        { text: 'Start', enabled: !!machine && canStart(machine), action: () => actions.start(machine) },
        separator,
        { text: 'Rename', enabled: !!machine && isWritable(machine), action: () => actions.rename(machine!) },
        { text: 'Clone', enabled: !!machine, action: () => library.clone(machine!) },
        { text: 'Export...', enabled: !!machine, action: () => actions.export(machine!) },
        separator,
        { text: 'Delete...', enabled: own, action: () => actions.deleting = machine! }
    ];
}
