import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';

// Browsers only allow threads if the server sends these two headers
const headers = {
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Embedder-Policy': 'require-corp'
};

// The version number is taken from package.json, without a zero at the end
const version = JSON.parse(readFileSync('package.json', 'utf8')).version.replace(/\.0$/, '');

// Bug reports also contain the commit the page was built from
function commit() {
    try {
        return execFileSync('git', ['describe', '--always', '--dirty'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    } catch { return 'unknown'; }
}

// Adds the licenses and the service worker to the finished page
function finish(): Plugin {
    let folder = '';
    return {
        name: 'finish',
        apply: 'build',
        configResolved(config) { folder = join(config.root, config.build.outDir); },
        closeBundle(error) {
            if (error) return;

            for (const name of ['LICENSE', 'THIRD-PARTY.md', 'licenses']) cpSync(name, join(folder, name), { recursive: true });

            // GitHub Pages must not process the files
            writeFileSync(join(folder, '.nojekyll'), '');

            // Git must not change the line endings, because the service worker compares the files with their checksums
            writeFileSync(join(folder, '.gitattributes'), '* -text\n');

            const files: Record<string, string> = {};
            for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
                const path = join(entry.parentPath, entry.name);
                if (entry.name === '.DS_Store') rmSync(path);
                if (!entry.isFile() || entry.name.startsWith('.')) continue;
                const name = path.slice(folder.length + 1).replaceAll('\\', '/');
                if (/^(LICENSE|THIRD-PARTY|licenses|player\/)/.test(name)) continue;       // The player always comes from the server
                files[name] = createHash('sha256').update(readFileSync(path)).digest('hex').slice(0, 16);
            }
            const list = Object.fromEntries(Object.entries(files).sort(([a], [b]) => a < b ? -1 : 1));
            const code = readFileSync('src/service-worker.js', 'utf8').replace('__FILES__', () => JSON.stringify(list, null, 4));
            writeFileSync(join(folder, 'service-worker.js'), code);
        }
    };
}

// The finished page is written to 'dist', together with everything in 'public'
export default defineConfig({
    plugins: [svelte(), tailwindcss(), finish()],
    base: './',
    define: { __VERSION__: JSON.stringify(version), __COMMIT__: JSON.stringify(commit()) },
    build: { target: 'es2023', rolldownOptions: { input: ['index.html', 'player/index.html'] } },
    server: { headers },
    preview: { headers }
});
