import type { Core } from './core';

// A part of the emulator texture, in texels
export type Cutout = { x: number, y: number, w: number, h: number };

// The whole texture, including the blanking areas
export const fullArea = (width: number, height: number): Cutout => ({ x: 0, y: 0, w: width, h: height });

// Blends another picture into the one of the emulator (0 = foreground layer, 1 = background layer, 2 = mixed layers)
export type Overlay = { pixels: () => number, style: number, opacity: number };

const vertexShader = `#version 300 es
    uniform vec4 cutout;
    out vec2 uv;
    void main() {
        vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1);
        uv = cutout.xy + p * cutout.zw;
        gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
    }`;

// Interlaced pictures consist of two half pictures, which are woven together.
// The transition between two lines is as wide as a pixel of the screen, which
// gives all lines the same height without blurring them.
const fragmentShader = `#version 300 es
    precision highp float;
    uniform sampler2D longField, shortField;
    uniform int mode;
    uniform vec2 brightness;        // Long field, short field
    uniform bool sharp;             // Don't blur the columns either
    uniform sampler2D xray;
    uniform vec3 overlay;           // 1 = switched on, style, opacity
    in vec2 uv;
    out vec4 color;
    float sharpen(float x) {
        float center = floor(x - 0.5) + 0.5;
        return center + clamp((x - center - 0.5) / max(fwidth(x), 0.0001) + 0.5, 0.0, 1.0);
    }
    void main() {
        float height = float(textureSize(longField, 0).y);
        float line = uv.y * height;
        bool useLong = mode == 1 || (mode == 2 && fract(line) < 0.5);
        vec2 pos = vec2(uv.x, (mode == 2 ? floor(line) + 0.5 : sharpen(line)) / height);
        if (sharp) {
            float width = float(textureSize(longField, 0).x);
            pos.x = sharpen(uv.x * width) / width;
        }
        vec3 texel = useLong ? texture(longField, pos).rgb * brightness.x : texture(shortField, pos).rgb * brightness.y;

        // The same arithmetic as in sic64merge.frag: black parts of the overlay dim the picture
        if (overlay.x > 0.5) {
            vec3 effect = texture(xray, pos).rgb;

            // Narrow lines must not get lost if the picture is smaller than the texture
            float size = fwidth(uv.x);
            for (int i = 0; i < 4 && effect == vec3(0.0); i++) effect = texture(xray, pos + vec2((float(i) - 1.5) * 0.25 * size, 0.0)).rgb;
            bool isEffect = effect != vec3(0.0);
            float opacity = overlay.z;
            if (isEffect) texel = overlay.y == 1.0 ? effect : mix(effect, texel, 1.0 - opacity);
            else if (overlay.y > 0.5) texel *= overlay.y == 1.0 ? opacity : 1.0 - opacity;
        }
        color = vec4(texel, 1.0);
    }`;

export class Video {

    private gl: WebGL2RenderingContext;
    private mode: WebGLUniformLocation;
    private brightness: WebGLUniformLocation;
    private cutout: WebGLUniformLocation;
    private overlayLocation: WebGLUniformLocation;
    private hadOverlay = false;
    private lastNr = -1;
    private interlaced = false;
    private flickerCount = 0;

    // The loss of brightness of the two half pictures, which take turns (0 ... 1)
    jitter = 0;

    overlay?: Overlay;

    constructor(private core: Core, canvas: HTMLCanvasElement, { sharp = false } = {}) {

        const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });
        if (!gl) throw new Error('This browser does not support WebGL 2.');
        this.gl = gl;

        const program = gl.createProgram();
        for (const [type, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]] as const) {
            const shader = gl.createShader(type)!;
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader error');
            gl.attachShader(program, shader);
        }
        gl.linkProgram(program);
        gl.useProgram(program);

        const w = core._texWidth(), h = core._texHeight();
        for (const unit of [0, 1, 2]) {
            gl.activeTexture(gl.TEXTURE0 + unit);
            gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
            gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, unit === 2 ? gl.NEAREST : gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, unit === 2 ? gl.NEAREST : gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        }
        const location = (name: string) => gl.getUniformLocation(program, name)!;
        gl.uniform1i(location('longField'), 0);
        gl.uniform1i(location('shortField'), 1);
        gl.uniform1i(location('xray'), 2);
        gl.uniform1i(location('sharp'), sharp ? 1 : 0);
        this.cutout = location('cutout');
        this.overlayLocation = location('overlay');
        this.brightness = location('brightness');
        this.mode = location('mode');
    }

    // Browsers only allow a small number of contexts at the same time
    release() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }

    setCutout({ x, y, w, h }: Cutout) {
        const width = this.core._texWidth(), height = this.core._texHeight();
        this.gl.uniform4f(this.cutout, x / width, y / height, w / width, h / height);
    }

    private upload(unit: number, pixels: number) {
        const { core, gl } = this;
        const w = core._texWidth(), h = core._texHeight();
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(core.HEAPU8.buffer, pixels, w * h * 4));
    }

    // Draws the latest picture if it is a new one, or if it flickers
    draw(force = false) {

        const { core, gl, overlay } = this;
        const pixels = core._lockTexture();
        const info = core._getTextureInfo() >> 2;
        const nr = core.HEAP32[info], long = core.HEAP32[info + 1], prevLong = core.HEAP32[info + 2];
        const isNew = nr !== this.lastNr;

        if (isNew) {
            this.upload(long ? 0 : 1, pixels);
            this.lastNr = nr;
        }
        if (overlay) this.upload(2, overlay.pixels());
        core._unlockTexture();

        if (isNew) this.interlaced = long !== prevLong;
        const flickers = this.interlaced && this.jitter > 0;

        if (isNew || force || flickers || overlay || this.hadOverlay) {

            // Each half picture is dimmed for two refreshes of the screen
            const dimLong = this.flickerCount % 4 < 2;
            if (flickers) this.flickerCount++;
            const weight = 1 - this.jitter;
            gl.uniform2f(this.brightness, flickers && dimLong ? weight : 1, flickers && !dimLong ? weight : 1);
            gl.uniform1i(this.mode, this.interlaced ? 2 : long ? 1 : 0);
            gl.uniform3f(this.overlayLocation, overlay ? 1 : 0, overlay?.style ?? 0, overlay?.opacity ?? 0);
            this.hadOverlay = !!overlay;
            gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
    }
}
