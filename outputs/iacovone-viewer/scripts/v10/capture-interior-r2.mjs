// R2 interior captures, robust against dev-server reloads (other agents edit src/ while we shoot): every shot re-checks that the page is loaded and in seat-preview mode.
// Usage: node --experimental-websocket scripts/v10/capture-interior-r2.mjs <url> <outDir> <prefix> <poses.json> [sector ...]
// Free poses are drawn inside the seat camera mode (looser constraints) and exported straight from the WebGL canvas (1440x900, no DOM overlay): threejs__<prefix>-<pose>.jpg
import { mkdir, writeFile, readFile } from 'node:fs/promises'; import { resolve, join } from 'node:path';
import { launch, waitLoaded, sleep } from '../v9/cdp.mjs';
const [base, outArg, tag, posesFile, ...sectors] = process.argv.slice(2); const out = resolve(outArg); await mkdir(out, { recursive: true });
const POSES = posesFile && posesFile !== '-' ? JSON.parse(await readFile(posesFile, 'utf8')) : [];
const page = await launch({ port: 9743, width: 1440, height: 900, dpr: 1 });
await page.send('Page.navigate', { url: base }); await waitLoaded(page); await sleep(2500);
async function ensureSeat(sector) {
  for (let t = 0; t < 4; t++) {
    const st = await page.evaluate('(() => { const a = window.__iacovone; return a?.state ? a.state() : null; })()');
    if (!st || !st.loaded) { await sleep(1500); await waitLoaded(page); await sleep(2000); continue; }
    if (st.seat && st.mode !== 'explore') return st;
    await page.evaluate('window.__iacovone.go("explore", { instant: true })');
    await page.evaluate(`(() => { const a = window.__iacovone; a.seek('seats', { sector: ${JSON.stringify(sector)}, view: 'preview', seat: a.seats().representative(${JSON.stringify(sector)}) }); })()`);
    await sleep(1800);
  }
  return null;
}
const info = [];
for (const sector of sectors) {
  await page.evaluate('window.__iacovone.go("explore", { instant: true })');
  await page.evaluate(`(() => { const a = window.__iacovone; a.seek('seats', { sector: ${JSON.stringify(sector)}, view: 'preview', seat: a.seats().representative(${JSON.stringify(sector)}) }); })()`);
  await sleep(1800); await page.evaluate('window.__iacovone.snap?.()'); await sleep(500);
  const r = await page.evaluate(`(() => { const a = window.__iacovone; a.renderer.render(a.scene, a.camera); const i = a.renderer.info.render; return { state: a.state(), calls: i.calls, tri: i.triangles }; })()`);
  info.push({ shot: sector, ...r }); await page.shot(join(out, `threejs__${tag}-${sector}.jpg`));
}
for (const v of POSES) {
  await ensureSeat(v.sector || 'west');
  const js = `(() => { const a = window.__iacovone; a.director.cancel(); a.controls.minDistance = 0; a.controls.maxDistance = 1e4; a.controls.minPolarAngle = 0; a.controls.maxPolarAngle = Math.PI;
    a.camera.position.set(${v.position.join(',')}); a.controls.target.set(${v.target.join(',')}); a.camera.fov = ${v.fov}; a.camera.updateProjectionMatrix(); a.controls.update(); a.camera.lookAt(a.controls.target);
    a.renderer.render(a.scene, a.camera); const i = a.renderer.info.render; return { calls: i.calls, tri: i.triangles, size: [a.renderer.domElement.width, a.renderer.domElement.height] }; })()`;
  await page.evaluate(js); await sleep(700);
  const r = await page.evaluate(`(() => { const a = window.__iacovone; a.renderer.render(a.scene, a.camera); const i = a.renderer.info.render; return { calls: i.calls, tri: i.triangles, url: a.renderer.domElement.toDataURL('image/jpeg', 0.92), loaded: a.state().loaded }; })()`);
  if (!r?.url) { console.log('FAILED', v.name); continue; }
  await writeFile(join(out, `threejs__${tag}-${v.name}.jpg`), Buffer.from(r.url.split(',')[1], 'base64')); info.push({ shot: v.name, calls: r.calls, tri: r.tri });
}
await writeFile(join(out, `threejs__${tag}-info.json`), JSON.stringify(info, null, 1)); console.log(JSON.stringify(info.map(i => [i.shot, i.calls, i.tri]))); await page.close();
