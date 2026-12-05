// V10 LAN preview build for the owner's phone: like the public build (neutral crest) PLUS the pilot GLB selectable with ?glb=pilot. NEVER publish this folder.
// Usage: node scripts/v10/build-lan-preview.mjs [outDir=dist-lan-v10]   then   python3 scripts/v10/serve-lan.py dist-lan-v10
import { execFileSync } from 'node:child_process'; import { readdir, rm, mkdir, copyFile } from 'node:fs/promises'; import { join, resolve } from 'node:path';
const root = resolve(new URL('../..', import.meta.url).pathname), out = resolve(root, process.argv[2] ?? 'dist-lan-v10');
const env = { ...process.env, VITE_PILOT_PREVIEW: '1' }; delete env.VITE_PUBLISH_CREST;
execFileSync('npx', ['vite', 'build', '--base', './', '--outDir', out, '--emptyOutDir'], { cwd: root, env, stdio: 'inherit' });
const keep = new Set(['index.html', 'iacovone-v4-professional-web.glb', 'assets', 'textures', 'hdri', 'v10']);
for (const name of await readdir(out)) if (!keep.has(name)) { await rm(join(out, name), { recursive: true, force: true }); console.log('removed', name); }
await rm(join(out, 'v10'), { recursive: true, force: true }); await mkdir(join(out, 'v10'), { recursive: true }); await copyFile(join(root, 'public/v10/pilot-web.glb'), join(out, 'v10/pilot-web.glb'));
console.log('LAN preview ready:', out);
