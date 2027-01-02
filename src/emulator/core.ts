// The functions exported by all emulators (see the folder 'bridge')
export interface Core {

    HEAPU8: Uint8Array;
    HEAP32: Int32Array;
    HEAPF32: Float32Array;
    HEAPF64: Float64Array;
    UTF8ToString(ptr: number): string;
    stringToUTF8(text: string, ptr: number, size: number): void;
    lengthBytesUTF8(text: string): number;

    _malloc(size: number): number;
    _free(ptr: number): void;

    _launch(): number;
    _closeEmulator(): void;         // Frees the memory. The last function to be called.
    _getLastError(): number;
    _writeFile(path: number, ptr: number, size: number): number;
    _readFile(path: number, size: number): number;
    _deleteFile(path: number): void;
    _loadVm(path: number): number;
    _getLoadError(): number;
    _run(): number;
    _pause(): number;
    _powerOff(): number;
    _hardReset(): number;
    _softReset(): number;
    _getStatus(): number;

    _takeSnapshot(): number;
    _restoreSnapshot(path: number): number;
    _getSnapshotState(): number;
    _getSnapshotError(): number;

    _wakeUp(): void;

    _texWidth(): number;
    _texHeight(): number;
    _lockTexture(): number;
    _unlockTexture(): void;
    _getTextureInfo(): number;

    _getShellEvents(): number;
    _getShellText(): number;
    _getShellCursor(): number;
    _pressShellKey(key: number, shift: number): void;
    _typeIntoShell(text: number): void;

    _setSampleRate(hz: number): void;
    _readAudio(): number;
}

// The player is embedded in other web pages, where browsers don't allow threads. It lives in a folder of its own and has
// its own versions of the emulators (see player/index.html).
export const isPlayer = 'player' in document.documentElement.dataset;

// The address of a file in the folder 'public'
export const addressOf = (path: string) => new URL(isPlayer ? `../${path}` : path, document.baseURI).href;

// Files are missing without a connection, or if a new version of the page has been published
const advice = 'Check your connection and reload the page.';

// Loads a file from the folder 'public'
export async function fetchBytes(path: string) {
    const response = await fetch(addressOf(path)).catch(() => null);
    if (!response?.ok) throw new Error(`Can't load ${path}. ${advice}`);
    return new Uint8Array(await response.arrayBuffer());
}

// Loads an emulator. They are not a part of the page, so only the ones that are used are downloaded.
export async function loadCore<T extends Core>(name: string): Promise<T> {
    if (!isPlayer && !crossOriginIsolated) throw new Error('This browser does not allow web pages to use threads, which the emulator needs. Try a normal window instead of a private one, or a newer browser.');
    const module = await import(/* @vite-ignore */ addressOf(`${isPlayer ? 'player/' : ''}core/${name}.js`)).catch(() => { throw new Error(`Can't load the emulator. ${advice}`); });
    return module.default();
}
