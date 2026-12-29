// Starts the service worker (see service-worker.js) and switches to a new version of the page

const flag = 'reloaded';

function timeout<T>(promise: Promise<T>, ms: number) {
    return Promise.race([promise, new Promise<undefined>((resolve) => setTimeout(resolve, ms))]);
}

// Asks a new version to replace the current one. It refuses if the page is open in another tab.
async function activate(worker: ServiceWorker) {
    const { port1, port2 } = new MessageChannel();
    const answer = new Promise<boolean>((resolve) => port1.onmessage = (e) => resolve(e.data));
    const changed = new Promise<boolean>((resolve) =>
        navigator.serviceWorker.addEventListener('controllerchange', () => resolve(true), { once: true }));
    worker.postMessage('activate', [port2]);
    return !!await timeout(answer, 1000) && !!await timeout(changed, 3000);
}

// Has to be called before the page is shown. Returns true if the page is going to be loaded again.
export async function prepare() {

    // A web server that sends the headers itself doesn't need the service worker. This keeps it out of
    // the way during development.
    const { serviceWorker } = navigator;
    if (import.meta.env.DEV || !serviceWorker || crossOriginIsolated && !serviceWorker.controller) return false;

    try {
        if (crossOriginIsolated) {
            sessionStorage.removeItem(flag);

            const registration = await serviceWorker.getRegistration();
            if (!registration?.waiting || !await activate(registration.waiting)) return false;

        } else {

            // Only try it once. Some browsers don't support threads at all.
            if (sessionStorage.getItem(flag)) return false;
            await serviceWorker.register(new URL('service-worker.js', document.baseURI));
            if (!await timeout(serviceWorker.ready, 20000)) return false;
            sessionStorage.setItem(flag, 'true');
        }

        // Browsers may keep this empty page and show it again when the user reloads or goes back.
        // Chrome ignores a reload during this event, so it has to be delayed.
        addEventListener('pageshow', (e) => { if (e.persisted) setTimeout(() => location.reload(), 50); });
        location.reload();
        return true;

    } catch (e) {
        console.warn(e);
        return false;
    }
}

// Has to be called when the page is shown. Stores the files that are needed to work without a connection.
export function complete() {
    navigator.serviceWorker?.controller?.postMessage('complete');
}
