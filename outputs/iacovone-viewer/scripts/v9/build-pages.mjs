// GitHub Pages build: relative base, NO VITE_PUBLISH_CREST (public hosts get the neutral crest placeholder), only the files the viewer loads, .nojekyll.
// Usage: node scripts/v9/build-pages.mjs [outDir=dist-pages]
import { execFileSync } from 'node:child_process';
import { readdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
const root = resolve(new URL('../..', import.meta.url).pathname), out = resolve(root, process.argv[2] ?? 'dist-pages');
const env = { ...process.env }; delete env.VITE_PUBLISH_CREST;
execFileSync('npx', ['vite', 'build', '--base', './', '--outDir', out, '--emptyOutDir'], { cwd: root, env, stdio: 'inherit' });
const keep = new Set(['index.html', 'iacovone-v4-professional-web.glb', 'assets', 'textures', 'hdri']);
for (const name of await readdir(out)) if (!keep.has(name)) { await rm(join(out, name), { recursive: true, force: true }); console.log('removed', name); }
await writeFile(join(out, '.nojekyll'), '');
console.log('pages build ready:', out);
