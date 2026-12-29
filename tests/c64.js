// See c64.html. All functions of the emulator are described in bridge/c64.cpp.

import audioPlayer from '../src/emulator/audio-player.js?url&no-inline';

const core = window.core = await (await import(/* @vite-ignore */ new URL('/core/c64.js', location.href).href)).default();
const status = document.getElementById('status');
const context = document.querySelector('canvas').getContext('2d');

function check(ok) {
    if (!ok) status.textContent = 'Error: ' + core.UTF8ToString(core._getLastError());
    return !!ok;
}

function withText(text, fn) {
    const size = core.lengthBytesUTF8(text) + 1, ptr = core._malloc(size);
    core.stringToUTF8(text, ptr, size);
    const result = fn(ptr);
    core._free(ptr);
    return result;
}

function withBytes(bytes, fn) {
    const ptr = core._malloc(bytes.length);
    core.HEAPU8.set(bytes, ptr);
    const result = fn(ptr, bytes.length);
    core._free(ptr);
    return result;
}

check(core._launch());
check(core._run());


//
// Picture and state
//

const width = core._texWidth(), names = ['power', 'paused', 'warp', 'mhz', 'fps', 'load', 'audio', 'vm', 'cartridge', 'tape', 'play', 'motor', 'counter',
    ...[8, 9].flatMap((nr) => ['on', 'rom', 'disk', 'modified', 'protected', 'red', 'green', 'spinning', 'writing', 'halftrack'].map((name) => name + nr))];
let latest = -1;

window.state = () => Object.fromEntries(Array.from(core.HEAPF64.subarray(core._getStatus() >> 3).slice(0, names.length), (value, i) => [names[i], value]));

function draw() {

    // The visible part of the picture (see SiC64Renderer.cpp)
    const x = 104, y = 16, w = 383, h = core._isPal() ? 283 : 233;
    if (context.canvas.height !== h) context.canvas.height = h;

    const pixels = core._lockTexture(), nr = core.HEAP32[core._getTextureInfo() >> 2];
    if (nr !== latest) {
        latest = nr;
        const image = context.createImageData(w, h);
        for (let row = 0; row < h; row++) {
            const start = pixels + 4 * ((y + row) * width + x);
            image.data.set(core.HEAPU8.subarray(start, start + 4 * w), 4 * row * w);
        }
        context.putImageData(image, 0, 0);
        window.drawn = (window.drawn ?? 0) + 1;
    }
    core._unlockTexture();
    core._wakeUp();
    requestAnimationFrame(draw);
}
draw();

setInterval(() => {
    const s = state();
    if (!status.textContent.startsWith('Error')) status.textContent = `${s.mhz.toFixed(2)} MHz, CPU load ${(100 * s.load).toFixed(0)} %`
        + `${s.cartridge ? ', cartridge' : ''}${s.tape ? `, tape ${s.counter}` : ''}${s.disk8 ? `, disk on track ${s.halftrack8 / 2}` : ''}${s.rom8 ? '' : ', no ROM for the disk drive'}`;
}, 250);


//
// Files
//

window.open = (name, bytes) => {

    status.textContent = '';
    const nr = 0, run = (fn) => check(withText(name, (namePtr) => withBytes(bytes, (ptr, size) => fn(namePtr, ptr, size))));
    switch (name.split('.').pop().toLowerCase()) {
        case 'crt': return run(core._attachCartridge);
        case 'tap': return run(core._insertTape) && withText('load\n', core._typeText) !== false && check(core._playTape());
        case 'd64': case 'g64': return run((name, ptr, size) => core._insertDisk(nr, name, ptr, size));

        case 'bin': case 'rom':

            // ROMs can only be changed while the machine is off. A drive can't be connected without a ROM.
            core._powerOff();
            check(withBytes(bytes, core._loadRom));
            if (state().rom8) check(withText('DRV.CONNECT', (option) => core._setOption(option, 1, 0)));
            return core._run();

        default: return run(core._flash) && withText('run\n', core._typeText);
    }
};

addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', async (e) => {
    e.preventDefault();
    for (const file of [...e.dataTransfer.files]) window.open(file.name, new Uint8Array(await file.arrayBuffer()));
});


//
// Keyboard (numbered as in C64Key.cpp) and joystick (GamePadAction)
//

const keys = Object.fromEntries([
    'Backquote Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal Backslash Home Backspace F1',
    'Tab KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Delete PageUp F3',
    'Escape CapsLock KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote End Enter F5',
    'ControlLeft ShiftLeft KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash ShiftRight - - F7 Space'
].join(' ').split(' ').map((code, nr) => [code, nr]));
const { up, left, right, down, fire, releaseX, releaseY, releaseFire } = { up: 0, down: 1, left: 2, right: 3, fire: 4, releaseX: 7, releaseY: 8, releaseFire: 10 };
const joystick = { ArrowUp: [up, releaseY], ArrowDown: [down, releaseY], ArrowLeft: [left, releaseX], ArrowRight: [right, releaseX], AltLeft: [fire, releaseFire] };

for (const type of ['keydown', 'keyup']) addEventListener(type, (e) => {
    if (e.metaKey) return;
    if (e.code in joystick) { if (!e.repeat) core._triggerJoystick(1, joystick[e.code][type === 'keydown' ? 0 : 1]); }
    else if (e.code in keys) { if (!e.repeat) core._key(keys[e.code], type === 'keydown'); }
    else return;
    e.preventDefault();
});
addEventListener('blur', () => core._releaseKeys());


//
// Sound
//

addEventListener('pointerdown', async () => {
    const audio = new AudioContext({ latencyHint: 'interactive' });
    core._setSampleRate(audio.sampleRate);
    await audio.audioWorklet.addModule(audioPlayer);
    const player = new AudioWorkletNode(audio, 'audio-player', { outputChannelCount: [2] });
    window.peak = 0;
    player.port.onmessage = (e) => {
        window.dropouts = e.data;
        const pos = core._readAudio() >> 2, samples = core.HEAPF32.slice(pos, pos + 2 * 1024);
        for (const s of samples) window.peak = Math.max(window.peak, Math.abs(s));
        player.port.postMessage(samples, [samples.buffer]);
    };
    player.connect(audio.destination);
}, { once: true });
