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
  // only the combined experimental model is shipped; the page opens on it unless the URL already has parameters or ?v=9 (V9 as published)
  for (const name of await readdir(join(out, 'v10'))) if (name !== 'exp-all-web.glb') await rm(join(out, 'v10', name), { recursive: true, force: true });
  const boot = `<script>(function(){var q=location.search;if(/[?&]v=9\\b/.test(q)||/[?&](glb|clad|env|int|cam|lp)=/.test(q))return;
history.replaceState(null,'',location.pathname+(q?q+'&':'?')+'glb=exp-all&clad=P&env=v10&lp=low&int=v10&cam=fast'+location.hash);})();
document.addEventListener('DOMContentLoaded',function(){var b=document.createElement('div');b.textContent='Anteprima sperimentale V10 \u00b7 aggiungi ?v=9 all\u2019indirizzo per la V9';
b.style.cssText='position:fixed;left:50%;bottom:6px;transform:translateX(-50%);z-index:99999;background:rgba(10,20,40,.78);color:#fff;font:12px/1.2 system-ui,sans-serif;padding:5px 10px;border-radius:12px;pointer-events:none';document.body.appendChild(b);});</script>`;
  const file = join(out, 'index.html'); await writeFile(file, (await readFile(file, 'utf8')).replace('<head>', '<head>' + boot));
}
await writeFile(join(out, '.nojekyll'), '');
console.log('pages build ready:', out);
