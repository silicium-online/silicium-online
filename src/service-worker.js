// Stands between the page and the web server. It has three tasks:
//
// - It adds the two headers that browsers require for threads, because GitHub Pages can't send them.
// - It keeps the files of the page, so it starts faster and works without a connection.
// - It makes sure that all files belong to the same version, even if a new one is published while
//   somebody uses the page.
//
// The build (see vite.config.ts) fills in the list of all files with their checksums. Every new
// version therefore results in a new service worker, which is how browsers notice an update.

const files = __FILES__;

const cacheName = 'files';
const scope = self.registration.scope;
const pending = new Map();

// The files the hub needs to appear, and the ones needed to start a machine without a connection.
// Showcases and the other ROMs are stored when they are used.
const isBasic = (path) => /^(index\.html|assets\/.*\.(js|css))$/.test(path);
const isCommon = (path) => /^(index\.html|assets\/.*|core\/amiga.*|roms\/aros.*|showcases\/index\.json)$/.test(path);

// Files are stored under their checksum. An update only has to download what has changed.
const keyOf = (path) => new URL(`${path}?${files[path]}`, scope).href;

async function checksum(data) {
    const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('').slice(0, 16);
}

function withHeaders(response, body = response.body) {
    const headers = new Headers({
        'Content-Type': response.headers.get('Content-Type') ?? 'application/octet-stream',
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Embedder-Policy': 'require-corp'
    });
    return new Response(body, { status: response.status, statusText: response.statusText, headers });
}

async function download(path) {

    // The browser may have an outdated copy. In this case, the server is asked a second time.
    for (const mode of ['default', 'reload']) {

        const response = await fetch(new URL(path, scope), { cache: mode });
        if (!response.ok) break;

        const data = await response.arrayBuffer();
        if (await checksum(data) !== files[path]) continue;

        // The file can be used even if there is no space left to store it
        const cache = await caches.open(cacheName);
        await cache.put(keyOf(path), withHeaders(response, data)).catch(() => {});
        return withHeaders(response, data);
    }

    // Probably, a new version has been published
    self.registration.update().catch(() => {});
    throw new Error(`Can't load ${path}.`);
}

async function load(path) {
    const cache = await caches.open(cacheName);
    const stored = await cache.match(keyOf(path));
    if (stored) return stored;

    // Don't download a file twice at the same time
    if (!pending.has(path)) pending.set(path, download(path).finally(() => pending.delete(path)));
    return (await pending.get(path)).clone();
}

const loadAll = (filter) => Promise.all(Object.keys(files).filter(filter).map(load));

self.addEventListener('install', (event) => {

    // The first visitor waits for the installation, so it is kept short. An update is only used
    // once it is complete.
    event.waitUntil(loadAll(self.registration.active ? isCommon : isBasic));
});

self.addEventListener('activate', (event) => {

    // Remove the files of the previous version
    event.waitUntil((async () => {
        const cache = await caches.open(cacheName);
        const keys = new Set(Object.keys(files).map(keyOf));
        for (const request of await cache.keys()) if (!keys.has(request.url)) await cache.delete(request);
    })());
});

self.addEventListener('message', (event) => {

    // The page has been loaded. Get the files that are needed to start a machine.
    if (event.data === 'complete') event.waitUntil(loadAll(isCommon).catch(() => {}));

    // The page asks to switch to this version. This must not happen while another tab uses the old one.
    if (event.data === 'activate') event.waitUntil((async () => {
        const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        const accepted = tabs.length <= 1;
        event.ports[0].postMessage(accepted);
        if (accepted) await self.skipWaiting();
    })());
});

self.addEventListener('fetch', (event) => {

    const { request } = event;
    const url = new URL(request.url);
    if (request.method !== 'GET' || !url.href.startsWith(scope)) return;

    const path = decodeURIComponent(url.pathname.slice(new URL(scope).pathname.length)) || 'index.html';
    if (!Object.hasOwn(files, path)) return;

    event.respondWith(load(path).catch(async (error) => {

        // Show the new version if the old one is neither stored nor available anymore
        if (request.mode === 'navigate') return withHeaders(await fetch(request));
        console.warn(error.message);
        return Response.error();
    }));
});
