// R3 / PERF: production-like build for measurements (no Vite HMR full-reloads from other agents, minified, no module waterfall), keeping ?glb=<name> (VITE_PILOT_PREVIEW=1).
// Usage: node scripts/v10r3/build-perf.mjs <outDir> [glb-name ...]   (default keeps r2-all). The outDir must be OUTSIDE the project (e.g. the scratchpad): it is emptied.
// Only the GLBs named are copied into <outDir>/v10; everything else of public/v10 is removed.
import { execFileSync } from 'node:child_process'; import { readdir, rm, mkdir, copyFile } from 'node:fs/promises'; import { join, resolve } from 'node:path';
const root = resolve(new URL('../..', import.meta.url).pathname), out = resolve(process.argv[2] ?? ''), glbs = process.argv.slice(3).length ? process.argv.slice(3) : ['r2-all'];
if (!process.argv[2] || out.startsWith(root)) throw new Error('give an output folder outside outputs/iacovone-viewer');
const env = { ...process.env, VITE_PILOT_PREVIEW: '1' }; delete env.VITE_PUBLISH_CREST;
execFileSync('npx', ['vite', 'build', '--base', './', '--outDir', out, '--emptyOutDir'], { cwd: root, env, stdio: 'inherit' });
await rm(join(out, 'v10'), { recursive: true, force: true }); await mkdir(join(out, 'v10'), { recursive: true });
for (const g of glbs) await copyFile(join(root, `public/v10/${g}-web.glb`), join(out, `v10/${g}-web.glb`));
for (const name of await readdir(out)) if (!['index.html', 'iacovone-v4-professional-web.glb', 'assets', 'textures', 'hdri', 'v10'].includes(name)) await rm(join(out, name), { recursive: true, force: true });
console.log('perf build ready:', out, glbs.join(','));
