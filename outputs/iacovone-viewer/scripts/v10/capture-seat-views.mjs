// V10 interior experiment: capture the seat-preview views of a given GLB. Usage:
//   node --experimental-websocket scripts/v10/capture-seat-views.mjs <baseUrlWithQuery> <outDir> <prefix> [sector:view ...]   (default west:preview north:preview ...)
// Each shot: window.__iacovone.seek('seats', {sector, view:'preview'}) then a 1440x900 screenshot of the canvas. Also records draw calls / triangles (renderer.info).
import { mkdir, writeFile } from 'node:fs/promises'; import { resolve, join } from 'node:path';
import { launch, waitLoaded, sleep } from '../v9/cdp.mjs';
const [base, outArg, tag, ...specs] = process.argv.slice(2); const out = resolve(outArg); await mkdir(out, { recursive: true });
const posesFile = specs.find(a => a.endsWith('.json')); const POSES = posesFile ? JSON.parse(await (await import('node:fs/promises')).readFile(posesFile, 'utf8')) : null;   // free poses, applied inside the eye camera mode (looser constraints)
if (posesFile) specs.splice(specs.indexOf(posesFile), 1);
const SHOTS = specs.length ? specs : ['west', 'north', 'east', 'upper-west'];   // 'upper-<sector>' = row 6 of the upper ring, ~10 m off the axis
const page = await launch({ port: 9741, width: 1440, height: 900, dpr: 1 });
await page.send('Page.navigate', { url: base });
await waitLoaded(page); await sleep(2500);
const verify = await page.evaluate(`(() => { const a = window.__iacovone; let v10 = 0, n = 0; a.scene.traverse(o => { n++; if (o.name?.startsWith('V10I_')) v10++; }); return { url: location.href, objects: n, v10i: v10 }; })()`);
console.log('page check', JSON.stringify(verify));       // the page must really show the requested GLB (v10i > 0 for exp-int, 0 for V9)
const info = [];
for (const s of SHOTS) {
  const [name, extra] = s.split(':'); const upper = name.startsWith('upper-'); const sector = upper ? name.slice(6) : name;
  await page.evaluate('window.__iacovone.go("explore", { instant: true })');
  await page.evaluate(`(() => { const a = window.__iacovone, r = a.seats(); let seat = r.representative(${JSON.stringify(sector)});
    if (${upper}) { const lat = q => (q.sector === 'west' || q.sector === 'east') ? Math.abs(q.x) : Math.abs(q.z); seat = r.seats.filter(q => q.sector === ${JSON.stringify(sector)} && q.tier === 'U' && q.row === 6).reduce((b, q) => !b || Math.abs(lat(q) - 10) < Math.abs(lat(b) - 10) ? q : b, null); }
    a.seek('seats', { sector: ${JSON.stringify(sector)}, view: 'preview', seat }); })()`);
  await sleep(1500); await page.evaluate('window.__iacovone.snap?.()'); await sleep(500);
  const r = await page.evaluate(`(() => { const a = window.__iacovone; a.renderer.render(a.scene, a.camera); const i = a.renderer.info.render; return { state: a.state(), calls: i.calls, tri: i.triangles }; })()`);
  info.push({ shot: s, check: verify, ...r });
  await page.shot(join(out, `${tag}-${name}.jpg`));
}
if (POSES) {
  await page.evaluate('window.__iacovone.go("explore", { instant: true })');
  await page.evaluate(`(() => { const a = window.__iacovone; a.seek('seats', { sector: 'west', view: 'preview', seat: a.seats().representative('west') }); })()`); await sleep(1200);
  for (const v of POSES) {
    await page.evaluate(`(() => { const a = window.__iacovone; a.director.cancel(); a.controls.minDistance = 0; a.controls.maxDistance = 1e4; a.controls.minPolarAngle = 0; a.controls.maxPolarAngle = Math.PI; a.camera.position.set(${v.position.join(',')}); a.controls.target.set(${v.target.join(',')}); a.camera.fov=${v.fov}; a.camera.updateProjectionMatrix(); a.controls.update(); a.camera.lookAt(a.controls.target); a.renderer.render(a.scene, a.camera); })()`);
    await sleep(900); await page.shot(join(out, `${tag}-${v.name}.jpg`));
  }
}
await writeFile(join(out, `${tag}-info.json`), JSON.stringify(info, null, 1)); console.log(JSON.stringify(info.map(i => [i.shot, i.calls, i.tri, i.state.seat, i.state.camera]))); await page.close();
