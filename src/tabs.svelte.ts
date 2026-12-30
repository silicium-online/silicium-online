// Tells the other tabs of the browser which machine is open in this one, and in which state it is

import { SvelteMap } from 'svelte/reactivity';

export type State = 'off' | 'paused' | 'running';
type Status = { key: string, state: State };                            // The key identifies the machine
type Message = { tab: string, status?: Status, isNew?: boolean };       // Without a status, no machine is open

const lockOf = (tab: string) => `tab/${tab}`;

class Tabs {

    private others = new SvelteMap<string, Status>();
    private known = new Set<string>();
    private status?: Status;
    private readonly id = crypto.randomUUID();
    private readonly channel = new BroadcastChannel('tabs');

    constructor() {

        this.channel.onmessage = ({ data }: MessageEvent<Message>) => this.receive(data);

        // The browser releases the lock when this tab is closed, or if it crashes
        navigator.locks?.request(lockOf(this.id), () => {
            this.send(true);
            return new Promise(() => { });
        }).catch((e: Error) => console.warn(e));
    }

    private send(isNew = false) {
        this.channel.postMessage({ tab: this.id, status: this.status, isNew } satisfies Message);
    }

    private receive({ tab, status, isNew }: Message) {

        if (status) this.others.set(tab, status); else this.others.delete(tab);
        if (isNew && this.status) this.send();

        // Wait for the end of the other tab
        if (this.known.has(tab)) return;
        this.known.add(tab);
        navigator.locks?.request(lockOf(tab), () => { this.others.delete(tab); this.known.delete(tab); }).catch(() => { });
    }

    announce(status?: Status) {
        if (status?.key === this.status?.key && status?.state === this.status?.state) return;
        this.status = status;
        this.send();
    }

    // Returns the state of a machine that is open in another tab
    stateOf(key: string): State | undefined {
        return [...this.others.values()].find((status) => status.key === key)?.state;
    }
}

export const tabs = new Tabs();
