// The address of the current view. Everything behind the '#' stays in the browser, because
// the server only knows a single page:
//
//     #/                   The hub
//     #/machine/<id>       A machine of the library
//     #/machine/<id>/<s>   One of its snapshots
//     #/showcase/<id>      A showcase
//     #/amiga              An empty Amiga
//     #/c64                An empty C64
//     #/atari              An Atari 2600 without a cartridge

class Router {

    path = $state(location.hash);

    // Decides what happens when the address has changed (see running.svelte.ts). The view changes when it calls 'commit'.
    guard?: (target: string) => void;

    constructor() {

        // The back button, or an address entered by the user
        addEventListener('hashchange', () => this.follow());
    }

    open(target: string) {
        if (target === this.path) return;
        if (target !== location.hash) history.pushState(null, '', target);
        this.follow();
    }

    follow() {
        if (location.hash !== this.path) this.guard?.(location.hash);
    }

    // Shows the view that belongs to an address
    commit(target: string) {
        if (target !== location.hash) history.pushState(null, '', target || '#/');
        this.path = target;
    }

    // Returns to the address of the current view
    stay() { this.commit(this.path); }
}

export const router = new Router();
