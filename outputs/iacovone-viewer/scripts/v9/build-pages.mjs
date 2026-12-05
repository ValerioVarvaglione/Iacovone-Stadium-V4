// GitHub Pages build: relative base, NO VITE_PUBLISH_CREST (public hosts get the neutral crest placeholder), only the files the viewer loads, .nojekyll.
// Usage: node scripts/v9/build-pages.mjs [outDir=dist-pages] [--with-crest]
// --with-crest: owner-decision build (VITE_PUBLISH_CREST=1 + crest/taranto-crest.png copied from the gitignored private/ folder). Use only on the owner's explicit request; audit-dist.mjs will (correctly) flag it.
import { execFileSync } from 'node:child_process';
import { readdir, rm, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
const root = resolve(new URL('../..', import.meta.url).pathname), withCrest = process.argv.includes('--with-crest'), out = resolve(root, process.argv.slice(2).find(a => !a.startsWith('--')) ?? 'dist-pages');
const env = { ...process.env }; delete env.VITE_PUBLISH_CREST; if (withCrest) env.VITE_PUBLISH_CREST = '1';
execFileSync('npx', ['vite', 'build', '--base', './', '--outDir', out, '--emptyOutDir'], { cwd: root, env, stdio: 'inherit' });
const keep = new Set(['index.html', 'iacovone-v4-professional-web.glb', 'assets', 'textures', 'hdri', ...(withCrest ? ['crest'] : [])]);
for (const name of await readdir(out)) if (!keep.has(name)) { await rm(join(out, name), { recursive: true, force: true }); console.log('removed', name); }
if (withCrest) { await mkdir(join(out, 'crest'), { recursive: true }); await copyFile(join(root, 'private/taranto-crest.png'), join(out, 'crest/taranto-crest.png')); }
await writeFile(join(out, '.nojekyll'), '');
console.log('pages build ready:', out);
