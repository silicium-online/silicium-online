import type { Core } from './core';

// A part of the emulator texture, in texels
export type Cutout = { x: number, y: number, w: number, h: number };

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
    in vec2 uv;
    out vec4 color;
    void main() {
        float height = float(textureSize(longField, 0).y);
        float line = uv.y * height;
        bool useLong = mode == 1 || (mode == 2 && fract(line) < 0.5);
        float center = floor(line - 0.5) + 0.5;
        float blend = clamp((line - center - 0.5) / max(fwidth(line), 0.0001) + 0.5, 0.0, 1.0);
        vec2 pos = vec2(uv.x, (mode == 2 ? floor(line) + 0.5 : center + blend) / height);
        color = vec4((useLong ? texture(longField, pos) : texture(shortField, pos)).rgb, 1.0);
    }`;

export class Video {

    private gl: WebGL2RenderingContext;
    private mode: WebGLUniformLocation;
    private lastNr = -1;

    constructor(private core: Core, canvas: HTMLCanvasElement, cutout: Cutout) {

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
        for (const unit of [0, 1]) {
            gl.activeTexture(gl.TEXTURE0 + unit);
            gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
            gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        }
        const location = (name: string) => gl.getUniformLocation(program, name)!;
        gl.uniform1i(location('longField'), 0);
        gl.uniform1i(location('shortField'), 1);
        gl.uniform4f(location('cutout'), cutout.x / w, cutout.y / h, cutout.w / w, cutout.h / h);
        this.mode = location('mode');
    }

    // Browsers only allow a small number of contexts at the same time
    release() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }

    // Draws the latest picture if it is a new one
    draw(force = false) {

        const { core, gl } = this;
        const pixels = core._lockTexture();
        const info = core._getTextureInfo() >> 2;
        const nr = core.HEAP32[info], long = core.HEAP32[info + 1], prevLong = core.HEAP32[info + 2];
        const isNew = nr !== this.lastNr;

        if (isNew) {
            const w = core._texWidth(), h = core._texHeight();
            gl.activeTexture(gl.TEXTURE0 + (long ? 0 : 1));
            gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE,
                             new Uint8Array(core.HEAPU8.buffer, pixels, w * h * 4));
            this.lastNr = nr;
        }
        core._unlockTexture();

        if (isNew || force) {
            gl.uniform1i(this.mode, long === prevLong ? (long ? 1 : 0) : 2);
            gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
    }
}
