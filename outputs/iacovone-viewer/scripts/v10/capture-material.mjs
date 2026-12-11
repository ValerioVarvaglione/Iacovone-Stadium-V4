// V10 material/lighting evidence: one headless Chrome (CDP port 9750), several URL variants, the SAME poses/FOV for each, raw Three.js canvas screenshots (no post-processing).
// Usage: node --experimental-websocket scripts/v10/capture-material.mjs <outDir> <poses|all> <tag>=<query> [<tag>=<query> ...] [--base=http://127.0.0.1:5199/] [--tod=0.0] [--json=poses.json]
//   e.g.  capture-material.mjs ../../docs/v10/refine/material hero,facade-close A='clad=A' U='clad=U' V9=''
// A pose with "hero": true uses the in-app explore pose; others place the camera exactly. Camera collision/min-distance guards are lifted for close-ups (diagnostic only).
import { mkdir, readFile } from 'node:fs/promises'; import { resolve, join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
import { launch, waitLoaded, sleep } from '../v9/cdp.mjs';
const args = process.argv.slice(2), flag = (n, d) => args.find(a => a.startsWith(`--${n}=`))?.split('=').slice(1).join('=') ?? d;
const pos = args.filter(a => !a.startsWith('--')); const [outArg, posesArg, ...variants] = pos;
const here = dirname(fileURLToPath(import.meta.url)); const POSES = JSON.parse(await readFile(resolve(flag('json', join(here, 'poses-material.json'))), 'utf8'));
const names = posesArg === 'all' ? Object.keys(POSES) : posesArg.split(','); const base = flag('base', 'http://127.0.0.1:5199/'); const tod = flag('tod', null);
const out = resolve(outArg); await mkdir(out, { recursive: true });
const page = await launch({ port: 9750, width: 1440, height: 900 });
for (const variant of variants) {
  const [tag, query = ''] = [variant.slice(0, variant.indexOf('=')), variant.slice(variant.indexOf('=') + 1)];
  await page.send('Page.navigate', { url: `${base}?${query}${query ? '&' : ''}intro=0` });
  await sleep(1500); await waitLoaded(page); await sleep(2500);
  await page.evaluate('window.__iacovone.skipIntro()');
  // guard against attaching to another agent's page: the loaded URL and (for ?glb=) the scene objects must match this variant
  const seen = await page.evaluate(`({ href: location.href, names: (() => { const n = new Set(); window.__iacovone.scene.traverse(o => n.add(o.name)); return [...n]; })() })`);
  const glb = new URLSearchParams(query).get('glb');
  if (!seen.href.includes(query.split('&')[0]) || (glb === 'exp-env' && !seen.names.includes('FACADE_V10_skin')) || (glb === 'exp-int' && seen.names.some(n => n === 'FACADE_V51_panels') && !seen.names.some(n => /V10|INT_|exp/i.test(n)))) throw new Error(`page mismatch for ${tag}: ${seen.href}`);
  // raw canvas only: hide the DOM UI (cards, bars) so every tile shows the same unobstructed Three.js frame (no pixels are altered)
  await page.evaluate(`(() => { const c = window.__iacovone.renderer.domElement; const keep = new Set(); for (let e = c; e; e = e.parentElement) keep.add(e);
    const st = document.createElement('style'); st.textContent = 'body *:not(canvas){pointer-events:none}'; document.head.append(st);
    for (const e of document.body.querySelectorAll('*')) if (!keep.has(e) && !c.contains(e)) { let anc = false; for (let x = e.parentElement; x; x = x.parentElement) if (keep.has(x) && x !== document.body) { anc = true; break; } if (anc || e.parentElement === document.body) e.style.visibility = 'hidden'; } })()`); if (tod !== null) await page.evaluate(`window.__iacovone.setTod(${tod})`);
  for (const name of names) {
    const v = POSES[name]; if (!v) throw new Error(`unknown pose ${name}`);
    if (v.tod !== undefined) await page.evaluate(`window.__iacovone.setTod(${v.tod})`); else if (tod === null) await page.evaluate('window.__iacovone.setTod(0)');
    if (v.cmd) await page.evaluate(v.cmd);          // e.g. seek('seats', {sector:'west', view:'preview'}): the in-app seat view
    else if (v.hero) await page.evaluate('window.__iacovone.go("explore", { instant: true }); window.__iacovone.snap()');
    else await page.evaluate(`(() => { const a = window.__iacovone; a.director.cancel(); a.controls.minDistance = 0; a.controls.minPolarAngle = 0; a.controls.maxPolarAngle = Math.PI; a.camera.near = 0.2;
      a.camera.position.set(${v.position.join(',')}); a.controls.target.set(${v.target.join(',')}); a.camera.fov = ${v.fov ?? 40}; a.camera.updateProjectionMatrix(); a.controls.update(); a.camera.lookAt(a.controls.target); a.snap?.(); return true; })()`);
    await sleep(1400);
    await page.evaluate('window.__iacovone.renderer.render(window.__iacovone.scene, window.__iacovone.camera)');
    await page.shot(join(out, `${tag}__${name}.jpg`), 90); console.log('shot', tag, name);
  }
}
await page.close();
