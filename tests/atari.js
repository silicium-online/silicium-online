// See atari.html. All functions of the emulator are described in bridge/atari.cpp.

import audioPlayer from '../src/emulator/audio-player.js?url&no-inline';

const core = window.core = await (await import(/* @vite-ignore */ new URL('/core/atari.js', location.href).href)).default();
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

const width = core._texWidth(), names = ['power', 'paused', 'warp', 'mhz', 'fps', 'load', 'audio', 'vm', 'cartridge', 'bw', 'diffA', 'diffB', 'port1', 'port2'];
let latest = -1;

window.state = () => Object.fromEntries(Array.from(core.HEAPF64.subarray(core._getStatus() >> 3).slice(0, names.length), (value, i) => [names[i], value]));

function draw() {

    // The visible part of the picture (see Si2600Renderer.cpp)
    const [y, h] = core.HEAP32.subarray(core._getVideoTraits() >> 2), x = 18, w = 192;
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
    if (!status.textContent.startsWith('Error')) status.textContent = `${s.mhz.toFixed(2)} MHz, ${s.fps.toFixed(0)} fps, CPU load ${(100 * s.load).toFixed(0)} %`
        + (s.cartridge ? ', ' + core.UTF8ToString(core._getCartridgeInfo()).split('\n').join(' | ') : ', no cartridge');
}, 250);


//
// Files
//

window.open = (name, bytes) => {

    status.textContent = '';
    return check(withText(name, (namePtr) => withBytes(bytes, (ptr, size) => core._attachCartridge(namePtr, ptr, size))));
};

addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', async (e) => {
    e.preventDefault();
    for (const file of [...e.dataTransfer.files]) window.open(file.name, new Uint8Array(await file.arrayBuffer()));
});


//
// Joystick (GamePadAction), paddle, and switches (PanelSwitch)
//

const [up, down, left, right, fire, releaseX, releaseY, , releaseFire] = Array(9).keys();
const joystick = { ArrowUp: [up, releaseY], ArrowDown: [down, releaseY], ArrowLeft: [left, releaseX], ArrowRight: [right, releaseX], AltLeft: [fire, releaseFire] };
const buttons = { F1: 1, F2: 0 }, switches = { F3: [2, 'bw'], F4: [3, 'diffA'], F5: [4, 'diffB'] };

for (const type of ['keydown', 'keyup']) addEventListener(type, (e) => {
    const pressed = type === 'keydown';
    if (e.metaKey) return;
    if (e.code in joystick) { if (!e.repeat) core._triggerJoystick(0, joystick[e.code][pressed ? 0 : 1]); }
    else if (e.code in buttons) core._setSwitch(buttons[e.code], pressed);
    else if (e.code in switches) { if (pressed && !e.repeat) core._setSwitch(switches[e.code][0], !state()[switches[e.code][1]]); }
    else return;
    e.preventDefault();
});
context.canvas.addEventListener('mousemove', (e) => core._movePaddle(0, 0, e.movementX / 250));
context.canvas.addEventListener('mousedown', () => core._pressPaddle(0, 0, true));
addEventListener('mouseup', () => core._pressPaddle(0, 0, false));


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
