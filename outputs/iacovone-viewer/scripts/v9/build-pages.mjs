// GitHub Pages build: relative base, NO VITE_PUBLISH_CREST (public hosts get the neutral crest placeholder), only the files the viewer loads, .nojekyll.
// Usage: node scripts/v9/build-pages.mjs [outDir=dist-pages] [--with-crest]
// --with-crest: owner-decision build (VITE_PUBLISH_CREST=1 + crest/taranto-crest.png copied from the gitignored private/ folder). Use only on the owner's explicit request; audit-dist.mjs will (correctly) flag it.
import { execFileSync } from 'node:child_process';
import { readdir, rm, writeFile, mkdir, copyFile, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
const root = resolve(new URL('../..', import.meta.url).pathname), withCrest = process.argv.includes('--with-crest'), v10 = process.argv.includes('--v10'), out = resolve(root, process.argv.slice(2).find(a => !a.startsWith('--')) ?? 'dist-pages');
const env = { ...process.env }; delete env.VITE_PUBLISH_CREST; if (withCrest) env.VITE_PUBLISH_CREST = '1'; if (v10) env.VITE_PILOT_PREVIEW = '1';   // --v10: experimental V10 sample for owner review (flags ?glb=/?env=/?int= enabled)
execFileSync('npx', ['vite', 'build', '--base', './', '--outDir', out, '--emptyOutDir'], { cwd: root, env, stdio: 'inherit' });
const keep = new Set(['index.html', 'iacovone-v4-professional-web.glb', 'assets', 'textures', 'hdri', ...(withCrest ? ['crest'] : []), ...(v10 ? ['v10'] : [])]);
for (const name of await readdir(out)) if (!keep.has(name)) { await rm(join(out, name), { recursive: true, force: true }); console.log('removed', name); }
if (withCrest) { await mkdir(join(out, 'crest'), { recursive: true }); await copyFile(join(root, 'private/taranto-crest.png'), join(out, 'crest/taranto-crest.png')); }
if (v10) {
  // Owner decision 2026-12-12: GitHub Pages always serves the LATEST build (no V9/V10 switch, no badge). Only the combined R2 model is shipped and the page opens on it
  // (the experimental flags are added to the address once, unless the URL already carries parameters). Older versions stay in git / earlier gh-pages commits.
  for (const name of await readdir(join(out, 'v10'))) if (name !== 'r2-all-web.glb') await rm(join(out, 'v10', name), { recursive: true, force: true });
  const boot = `<script>(function(){var q=location.search;if(/[?&](glb|clad|env|int|cam|lp|sb|sky|night)=/.test(q))return;
history.replaceState(null,'',location.pathname+(q?q+'&':'?')+'glb=r2-all&clad=P&env=v10&lp=low&int=v10&cam=fast&sb=v10&sky=B&night=r2'+location.hash);})();</script>`;
  const file = join(out, 'index.html'); await writeFile(file, (await readFile(file, 'utf8')).replace('<head>', '<head>' + boot));
}
await writeFile(join(out, '.nojekyll'), '');
console.log('pages build ready:', out);
