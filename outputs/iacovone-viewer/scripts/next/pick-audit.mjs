// Regression audit of picking (from the second independent QA): visible seats pick precisely, structurally hidden seats must NEVER be selectable/hoverable, marquee ignores hidden seats.
import { openNx, settle } from './nx-lib.mjs';
import { sleep } from '../v9/cdp.mjs';
import { writeFileSync, mkdirSync } from 'node:fs'; mkdirSync('/private/tmp/claude-501/pg/pick-audit', { recursive: true });
const mobile = process.argv.includes('--mobile'); const T = mobile ? 'm' : 'd';
const { page, errors } = await openNx({ uncapped: false, mobile }); const ev = e => page.evaluate(e); const res = {};
const mouse = (type, x, y, extra = {}) => page.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1, ...extra });
const touch = (type, pts) => page.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
const tap = async (x, y) => { if (mobile) { await touch('touchStart', [[x, y]]); await sleep(60); await touch('touchEnd', []); } else { await mouse('mouseMoved', x, y); await mouse('mousePressed', x, y); await sleep(40); await mouse('mouseReleased', x, y); } await sleep(250); };
const sel = () => ev(`window.__nx.selection.list()`);
// occlusion truth, independent from the app's own list: every model mesh that is DRAWN and opaque right now (seats, ground and thin rails/nets excluded)
const HID = `(() => { const nx = window.__nx, T = nx.THREE, s = nx.store, meshes = []; nx.model.root.traverse(o => { if (!o.isMesh || /^(Lower_ROW|Upper_ROW|URB_|ENV_|PITCH_)|glass|rail|goal|corner|_lines|LIGHT_V4|apron/i.test(o.name)) return; const m = [].concat(o.material)[0]; if (!m.visible || (m.transparent && m.opacity < 0.4)) return; for (let p = o; p; p = p.parent) if (!p.visible) return; meshes.push(o); });
  return i => { const p = new T.Vector3(s.x[i], s.floorY[i] + 0.6, s.z[i]); const c = nx.camera.position; const d = c.distanceTo(p); const rc = new T.Raycaster(c.clone(), p.clone().sub(c).normalize(), 0.3, d - 0.5); rc.firstHitOnly = true; return rc.intersectObjects(meshes, false).length > 0; }; })()`;
// 1. hero tap = zoom (not select)
await ev(`window.__nx.nxCam.goHome({ instant: true }); 0`); await settle(page); await sleep(500);
const heroCand = await ev(`(() => { const nx = window.__nx, s = nx.store, hid = ${HID}; for (let i = 0; i < s.count; i += 97) { const p = nx.project(i); if (p.z < 1 && p.x > 100 && p.x < innerWidth - 100 && p.y > 150 && p.y < innerHeight - 200 && s.status[i] === 0 && !hid(i)) return { i, p }; } return null; })()`);
const camBefore = await ev(`window.__nx.camera.position.toArray()`);
await tap(heroCand.p.x, heroCand.p.y); await settle(page); const camAfter = await ev(`window.__nx.camera.position.toArray()`);
res.heroTap = { selected: (await sel()).length, cameraMoved: +Math.hypot(...camBefore.map((v, k) => v - camAfter[k])).toFixed(1), seat: await ev(`window.__nx.store.ids[${heroCand.i}]`) };
await page.shot(`/private/tmp/claude-501/pg/pick-audit/${T}-01-after-hero-tap.jpg`, 80);
// 2. precision at sector zoom: tap projected centre of N visible seats (structurally visible), check selected == target
await ev(`window.__nx.selection.clear(); window.__nx.exitSeat?.(); window.__nx.nxCam.goHome({ instant: true }); 0`); await settle(page);
async function precision(label, stop, seatId, offsets) {
  await ev(`window.__nx.focusSeat(window.__nx.store.indexOf('${seatId}'), ${stop}); 0`); await settle(page, 15000); await sleep(600);
  const cands = await ev(`(() => { const nx = window.__nx, s = nx.store, hid = ${HID}, out = []; const W = innerWidth, H = innerHeight; for (let i = 0; i < s.count && out.length < 400; i++) { if (s.status[i] !== 0) continue; const p = nx.project(i); if (p.z >= 1 || p.x < 40 || p.x > W - 40 || p.y < 110 || p.y > H - 200) continue; out.push({ i, x: p.x, y: p.y, hid: hid(i) }); } return out; })()`);
  const vis = cands.filter(c => !c.hid), hid = cands.filter(c => c.hid); const pickN = (a, n) => a.filter((_, k) => k % Math.max(1, Math.floor(a.length / n)) === 0).slice(0, n);
  const r = { visibleCands: vis.length, hiddenCands: hid.length, tests: [] };
  for (const off of offsets) { let ok = 0, wrong = 0, none = 0, zoom = 0; const wrongEx = [];
    for (const c of pickN(vis, 15)) { await ev(`window.__nx.selection.clear(); 0`); const before = await ev(`window.__nx.camera.position.toArray().join()`); await tap(c.x + off[0], c.y + off[1]); const s = await sel(); const after = await ev(`window.__nx.camera.position.toArray().join()`);
      if (s.length === 1 && s[0] === c.i) ok++; else if (s.length === 1) { wrong++; if (wrongEx.length < 3) wrongEx.push(await ev(`[window.__nx.store.ids[${c.i}], window.__nx.store.ids[${s[0]}]]`)); } else if (before !== after) { zoom++; await ev(`window.__nx.focusSeat(window.__nx.store.indexOf('${seatId}'), ${stop}); 0`); await settle(page, 15000); } else none++; }
    r.tests.push({ offsetPx: off, ok, wrong, none, zoomInstead: zoom, wrongEx }); }
  // hidden seats: tap at their projection -> must not select THEM
  let hidSel = 0, hidTested = 0; const hidEx = [];
  for (const c of pickN(hid, 15)) { hidTested++; await ev(`window.__nx.selection.clear(); 0`); await tap(c.x, c.y); const s = await sel(); if (s.includes(c.i)) { hidSel++; if (hidEx.length < 4) hidEx.push(await ev(`window.__nx.store.ids[${c.i}]`)); } }
  r.hidden = { tested: hidTested, hiddenSeatSelected: hidSel, hidEx };
  await ev(`window.__nx.selection.clear(); 0`); await page.shot(`/private/tmp/claude-501/pg/pick-audit/${T}-${label}.jpg`, 80); res['precision_' + label] = r; console.log(label, JSON.stringify(r));
}
await precision('sector30', mobile ? 36 : 30, 'L-10-0030', [[0, 0], [3, 2], [6, -4]]);
await precision('upper40', mobile ? 46 : 40, 'U-06-0256', [[0, 0], [4, 3]]);
await precision('lowrows-from-upper', mobile ? 30 : 26, 'L-15-0088', [[0, 0]]);
// 3. hover (desktop)
if (!mobile) { const c = await ev(`(() => { const nx = window.__nx, s = nx.store; for (let i = 0; i < s.count; i += 7) { const p = nx.project(i); if (p.z < 1 && p.x > 300 && p.x < 1100 && p.y > 300 && p.y < 650 && s.status[i] === 0) return { i, ...p }; } })()`); await mouse('mouseMoved', c.x, c.y); await sleep(300); res.hover = { target: c.i, hover: await ev(`window.__nx.interaction.hover`), tip: await ev(`(document.querySelector('.nx-tip')?.innerText ?? '') + ' hidden=' + document.querySelector('.nx-tip')?.hidden`) }; await page.shot(`/private/tmp/claude-501/pg/pick-audit/${T}-hover.jpg`, 80); }
// 4. sold seat tap + message
const soldC = await ev(`(() => { const nx = window.__nx, s = nx.store, hid = ${HID}; for (let i = 0; i < s.count; i++) { if (s.status[i] !== 1) continue; const p = nx.project(i); if (p.z < 1 && p.x > 100 && p.x < innerWidth - 100 && p.y > 150 && p.y < innerHeight - 220 && !hid(i)) return { i, ...p }; } })()`);
await ev(`window.__nx.selection.clear(); 0`); await tap(soldC.x, soldC.y); await sleep(200); res.soldTap = { selected: (await sel()).length, toast: await ev(`[...document.querySelectorAll('.nx-toast, [role=status], [aria-live]')].map(e => e.textContent.trim()).filter(Boolean).join(' | ').slice(0, 200)`) }; await page.shot(`/private/tmp/claude-501/pg/pick-audit/${T}-sold-tap.jpg`, 80);
// 5. limit 6 by real taps
await ev(`window.__nx.selection.clear(); 0`); const free = await ev(`(() => { const nx = window.__nx, s = nx.store, hid = ${HID}, o = []; for (let i = 0; i < s.count && o.length < 8; i += 3) { if (s.status[i] !== 0) continue; const p = nx.project(i); if (p.z < 1 && p.x > 60 && p.x < innerWidth - 60 && p.y > 150 && p.y < innerHeight - 320 && !hid(i)) o.push({ i, ...p }); } return o; })()`);
for (const c of free) await tap(c.x, c.y); res.limit = { tapped: free.length, selected: (await sel()).length, toast: await ev(`[...document.querySelectorAll('[aria-live]')].map(e => e.textContent.trim()).filter(Boolean).join(' | ').slice(0, 200)`) }; await page.shot(`/private/tmp/claude-501/pg/pick-audit/${T}-limit.jpg`, 80);
// 6. marquee (desktop) from hero over the near stand (largely hidden behind facade/roof)
if (!mobile) { await ev(`window.__nx.selection.clear(); window.__nx.nxCam.goHome({ instant: true }); 0`); await settle(page); await sleep(400);
  const rect = [300, 520, 900, 700]; const inRect = await ev(`(() => { const nx = window.__nx, s = nx.store, hid = ${HID}; let n = 0, h = 0; for (let i = 0; i < s.count; i++) { if (s.status[i] !== 0) continue; const p = nx.project(i); if (p.z < 1 && p.x >= ${rect[0]} && p.x <= ${rect[2]} && p.y >= ${rect[1]} && p.y <= ${rect[3]}) { n++; if (hid(i)) h++; } } return { n, hidden: h }; })()`);
  await mouse('mouseMoved', rect[0], rect[1]); await mouse('mousePressed', rect[0], rect[1], { modifiers: 8 }); for (let k = 1; k <= 10; k++) { await mouse('mouseMoved', rect[0] + (rect[2] - rect[0]) * k / 10, rect[1] + (rect[3] - rect[1]) * k / 10, { buttons: 1, modifiers: 8 }); await sleep(20); } await mouse('mouseReleased', rect[2], rect[3], { modifiers: 8 }); await sleep(500);
  const s = await sel(); const hidSel = await ev(`(() => { const hid = ${HID}; return ${JSON.stringify(s)}.filter(i => hid(i)).map(i => window.__nx.store.ids[i]); })()`);
  res.marqueeHero = { rect, freeSeatsInRect: inRect, selected: s.length, selectedHiddenBehindStructure: hidSel, toast: await ev(`[...document.querySelectorAll('[aria-live]')].map(e => e.textContent.trim()).filter(Boolean).join(' | ').slice(0, 200)`) }; await page.shot(`/private/tmp/claude-501/pg/pick-audit/${T}-marquee-hero.jpg`, 80); }
const bad = Object.entries(res).filter(([k, v]) => k.startsWith('precision') && (v.hidden.hiddenSeatSelected > 0 || v.tests.some(t => t.ok < 15))).map(([k]) => k); if (res.marqueeHero && res.marqueeHero.selectedHiddenBehindStructure.length) bad.push('marqueeHero');
res.verdict = bad.length ? 'FAIL ' + bad.join(',') : 'PASS'; console.log('pick-audit', res.verdict); process.exitCode = bad.length ? 1 : 0;
res.errors = errors(); writeFileSync(`/private/tmp/claude-501/pg/pick-audit/pick-${T}.json`, JSON.stringify(res, null, 1)); console.log(JSON.stringify(res).slice(0, 3000)); await page.close(); process.exit(0);
