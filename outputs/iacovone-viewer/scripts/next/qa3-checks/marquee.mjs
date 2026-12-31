import { openNx, settle } from '/Users/valerio/Desktop/Iacovone/02-Worktrees/Iacovone-Next/outputs/iacovone-viewer/scripts/next/nx-lib.mjs';
import { sleep } from '/Users/valerio/Desktop/Iacovone/02-Worktrees/Iacovone-Next/outputs/iacovone-viewer/scripts/v9/cdp.mjs';
import { writeFileSync } from 'node:fs';
const OUT = '/private/tmp/claude-501/pg/qa3r';
const { page, errors } = await openNx({ uncapped: false }); const ev = e => page.evaluate(e);
const mouse = (type, x, y, extra = {}) => page.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1, ...extra });
await ev(`window.__q3 = { truth(i) { const nx = window.__nx, T = nx.THREE, s = nx.store, c = nx.camera.position, occ = nx.occluders; const yaw = s.yaw[i]; const side = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)); let free = 0;
  for (const [h, o] of [[0.45, 0], [0.6, 0], [0.95, 0], [0.6, 0.2], [0.6, -0.2]]) { const p = new T.Vector3(s.x[i], s.floorY[i] + h, s.z[i]).addScaledVector(side, o); const d = c.distanceTo(p); const rc = new T.Raycaster(c.clone(), p.clone().sub(c).normalize(), 0.3, d - 0.35); if (!rc.intersectObjects(occ, false).length) free++; } return free; } }; 0`);
const res = {};
async function test(tag, setup, rect) {
  await ev(`window.__nx.selection.clear(); window.__nx.nxCam.goHome({ instant: true }); 0`); await settle(page); if (setup) { await ev(`${setup}; 0`); await settle(page, 15000); } await sleep(600);
  const exp = await ev(`(() => { const nx = window.__nx, s = nx.store; let n = 0, vis = 0, hid = 0, visList = []; for (let i = 0; i < s.count; i++) { if (s.status[i] !== 0) continue; const p = nx.project(i); if (p.z < 1 && p.x >= ${rect[0]} && p.x <= ${rect[2]} && p.y >= ${rect[1]} && p.y <= ${rect[3]}) { n++; } } return { inRect: n }; })()`);
  const api = await ev(`(() => { const nx = window.__nx; const t0 = performance.now(); const r = nx.interaction.marqueeSeats(${rect[0]}, ${rect[1]}, ${rect[2]}, ${rect[3]}); const ms = performance.now() - t0; const t1 = performance.now(); const r2 = nx.interaction.marqueeSeats(${rect[0]}, ${rect[1]}, ${rect[2]}, ${rect[3]}, { max: 100000, budget: 100000 }); const ms2 = performance.now() - t1; return { n: r.length, ms: Math.round(ms), unboundedN: r2.length, unboundedMs: Math.round(ms2), list: r.slice(0, 200) }; })()`);
  const tr = await ev(`(() => { const q = window.__q3, L = ${JSON.stringify(api.list)}; let v = 0, h = 0, p = 0; for (const i of L) { const f = q.truth(i); if (f >= 4) v++; else if (f === 0) h++; else p++; } return { selectedTruthVisible: v, selectedTruthHidden: h, selectedPartial: p }; })()`);
  // real shift-drag
  await mouse('mouseMoved', rect[0], rect[1]); await mouse('mousePressed', rect[0], rect[1], { modifiers: 8 }); for (let k = 1; k <= 10; k++) { await mouse('mouseMoved', rect[0] + (rect[2] - rect[0]) * k / 10, rect[1] + (rect[3] - rect[1]) * k / 10, { buttons: 1, modifiers: 8 }); await sleep(20); } await mouse('mouseReleased', rect[2], rect[3], { modifiers: 8 }); await sleep(500);
  const sel = await ev(`window.__nx.selection.list()`); const selTruth = await ev(`${JSON.stringify(sel)}.map(i => [window.__nx.store.ids[i], window.__q3.truth(i)])`); const toast = await ev(`document.querySelector('.nx-toast')?.textContent`);
  await page.shot(`${OUT}/mq-${tag}.jpg`, 80);
  res[tag] = { rect, ...exp, api: { ...api, list: undefined }, ...tr, real: { selected: sel.length, selTruth, toast } }; console.log(tag, JSON.stringify(res[tag]));
}
const E = `window.__nx.focusSeat(window.__nx.store.ids.findIndex((id,i)=>window.__nx.store.sectors[window.__nx.store.sector[i]]==='east' && id.startsWith('L-14') && Math.abs(window.__nx.store.x[i])<8), 30)`;
await test('sector-E', E, [300, 300, 1100, 650]);
await test('sector-E-full', E, [40, 110, 1400, 780]);
await test('hero-full', null, [40, 110, 1400, 780]);
await test('hero-farstand', null, [500, 180, 1000, 330]);
await test('lowrows-from-upper', `window.__nx.focusSeat(window.__nx.store.indexOf('L-15-0088'), 26)`, [40, 110, 1400, 780]);
res.errors = errors(); writeFileSync(`${OUT}/marquee.json`, JSON.stringify(res, null, 1)); await page.close(); process.exit(0);
