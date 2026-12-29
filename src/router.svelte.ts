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

    // Asked before a view is left. Returns false to stay. The view can call 'proceed' later.
    guard?: (proceed: () => void) => boolean;

    constructor() {

        // The back button, or an address entered by the user
        addEventListener('hashchange', () => {

            const target = location.hash;
            if (target === this.path) return;
            if (this.mayLeave(target)) this.path = target;
            else history.pushState(null, '', this.path || '#/');
        });
    }

    private mayLeave(target: string) {
        return !this.guard || this.guard(() => this.commit(target));
    }

    private commit(target: string) {
        history.pushState(null, '', target);
        this.path = target;
    }

    open(target: string) {
        if (target !== this.path && this.mayLeave(target)) this.commit(target);
    }

    // The parts of the address, such as ['machine', 'Lemons']
    get parts() {
        try { return this.path.replace(/^#?\/?/, '').split('/').map(decodeURIComponent); } catch { return ['']; }
    }
}

export const router = new Router();
