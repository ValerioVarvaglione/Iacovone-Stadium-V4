// Static preview of the Next Experience for GitHub Pages, to be copied into a SUB-FOLDER (next/) of the gh-pages branch: the root keeps the released viewer.
// Only the files the preview loads are copied (public/ also holds private and experimental material, so it is never copied wholesale).
// Usage: node scripts/next/build-pages-next.mjs <outDir>     (needs the local model parts in public/nx2; run move-masts.mjs first)
import { build } from 'vite'; import { cp, mkdir, readFile, readdir, rename, stat, writeFile } from 'node:fs/promises'; import { createHash } from 'node:crypto'; import { execFileSync } from 'node:child_process'; import path from 'node:path';
const out = path.resolve(process.argv[2] ?? (() => { throw new Error('usage: build-pages-next.mjs <outDir>'); })());
await build({ configFile: 'vite.next.config.js', base: './', publicDir: false, logLevel: 'warn', build: { outDir: out, emptyOutDir: true } });
await rename(path.join(out, 'index-next.html'), path.join(out, 'index.html'));
const files = ['nx2/nx-core.glb', 'nx2/nx-truss.glb', 'nx2/nx-urban.glb', 'textures/seat_plastic_normal.jpg'];
for (const f of files) { await mkdir(path.dirname(path.join(out, f)), { recursive: true }); await cp(path.join('public', f), path.join(out, f)); }
const hash = async f => createHash('sha256').update(await readFile(path.join(out, f))).digest('hex').slice(0, 10);
const info = { commit: execFileSync('git', ['rev-parse', '--short', 'HEAD']).toString().trim(), date: new Date().toISOString(), parts: Object.fromEntries(await Promise.all(files.map(async f => [f, await hash(f)]))) };
await writeFile(path.join(out, 'build-info.json'), JSON.stringify(info, null, 2));
let bytes = 0; const list = []; for (const f of await readdir(out, { recursive: true })) { const s = await stat(path.join(out, f)); if (s.isFile()) { bytes += s.size; list.push(`${f} ${s.size}`); } }
console.log(list.sort().join('\n')); console.log(`total ${(bytes / 1e6).toFixed(2)} MB`);
