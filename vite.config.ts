import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';

// Browsers only allow threads if the server sends these two headers
const headers = {
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Embedder-Policy': 'require-corp'
};

// The finished page is written to 'dist', together with everything in 'public'
export default defineConfig({
    plugins: [svelte(), tailwindcss()],
    base: './',
    build: { target: 'es2023' },
    server: { headers },
    preview: { headers }
});
