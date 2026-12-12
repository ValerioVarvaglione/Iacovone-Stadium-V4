// R3: what the recovery levels look like and what they keep: the stadium stays 3D, sectors can be picked, the seat view works. Captures hero / sector / seat view for ?recovery=0|1|2 and prints renderer numbers.
// (numbers are informational, taken on a loaded desktop Mac: the performance measurements belong to PERF)
// Usage: node --experimental-websocket scripts/v10r3-rel/recovery-views.mjs <baseUrl> <outDir>
import { mkdir, writeFile } from 'node:fs/promises'; import { join, resolve } from 'node:path';
import { launch, waitLoaded, sleep } from '../v9/cdp.mjs';
const [base, outArg] = process.argv.slice(2), out = resolve(outArg); await mkdir(out, { recursive: true });
const page = await launch({ width: 390, height: 844, dpr: 2, mobile: true }); const rows = [];
for (const level of [0, 1, 2]) {
  await page.send('Page.navigate', { url: `${base}?recovery=${level}&intro=0` }); await sleep(800); const t0 = Date.now(); await waitLoaded(page, 90000); const loadMs = Date.now() - t0; await sleep(2500);
  await page.evaluate('window.__iacovone.skipIntro && window.__iacovone.skipIntro()'); await sleep(800);
  const info = async () => page.evaluate(`(() => { const a = window.__iacovone, r = a.renderer.info; return { draw: r.render.calls, tri: r.render.triangles, programs: r.programs?.length, textures: r.memory.textures, geometries: r.memory.geometries, dpr: a.renderer.getPixelRatio(), canvas: a.renderer.domElement.width + 'x' + a.renderer.domElement.height, env: !!a.scene.environment, sunShadow: a.scene.children.some(o => o.isDirectionalLight && o.castShadow), level: window.__r3.cfg.recoveryLevel, recoveryLabel: window.__r3.cfg.recoveryPlan.label, state: a.state().step }; })()`);
  const row = { level, loadMs, hero: await info() }; await page.shot(join(out, `recovery${level}__hero.jpg`), 88);
  await page.evaluate(`window.__iacovone.go('sector', { sector: 'west', instant: true })`); await sleep(2200); row.sector = await info(); await page.shot(join(out, `recovery${level}__sector.jpg`), 88);
  row.pickedSector = await page.evaluate('window.__iacovone.state().sectorFocus');
  const seatOk = await page.evaluate(`(() => { const s = window.__iacovone.seats().seats.find(q => q.sector === 'east'); if (!s) return null; window.__iacovone.go('seats', { sector: 'east', view: 'preview', seat: s, instant: true }); return s.id; })()`); await sleep(2800);
  row.seatPreview = { seat: seatOk, ...(await info()), step: await page.evaluate('window.__iacovone.state().step'), view: await page.evaluate('window.__iacovone.state().view') }; await page.shot(join(out, `recovery${level}__seat.jpg`), 88);
  rows.push(row);
}
await writeFile(join(out, 'recovery-views.json'), JSON.stringify(rows, null, 2)); console.log(JSON.stringify(rows.map(r => ({ level: r.level, loadMs: r.loadMs, hero: r.hero, sectorState: r.sector.state, pickedSector: r.pickedSector, seat: r.seatPreview })), null, 1));
await page.close();
