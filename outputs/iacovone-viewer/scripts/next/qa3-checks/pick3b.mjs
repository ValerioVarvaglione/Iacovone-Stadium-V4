import { openNx, settle } from '/Users/valerio/Desktop/Iacovone/02-Worktrees/Iacovone-Next/outputs/iacovone-viewer/scripts/next/nx-lib.mjs';
import { sleep } from '/Users/valerio/Desktop/Iacovone/02-Worktrees/Iacovone-Next/outputs/iacovone-viewer/scripts/v9/cdp.mjs';
import { writeFileSync } from 'node:fs';
const mobile = process.argv.includes('--mobile'); const T = mobile ? 'm' : 'd'; const OUT = '/private/tmp/claude-501/pg/qa3r/p';
const { page, errors } = await openNx({ uncapped: false, mobile }); const ev = e => page.evaluate(e);
const mouse = (type, x, y, extra = {}) => page.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1, ...extra });
const touch = (type, pts) => page.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
const tap = async (x, y) => { if (mobile) { await touch('touchStart', [[x, y]]); await sleep(60); await touch('touchEnd', []); } else { await mouse('mouseMoved', x, y); await mouse('mousePressed', x, y); await sleep(40); await mouse('mouseReleased', x, y); } await sleep(220); };
await ev(`window.__q3 = { truth(i) { const nx = window.__nx, T = nx.THREE, s = nx.store, c = nx.camera.position, occ = nx.occluders; const yaw = s.yaw[i]; const side = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)); let free = 0;
  for (const [h, o] of [[0.45, 0], [0.6, 0], [0.95, 0], [0.6, 0.2], [0.6, -0.2]]) { const p = new T.Vector3(s.x[i], s.floorY[i] + h, s.z[i]).addScaledVector(side, o); const d = c.distanceTo(p); const rc = new T.Raycaster(c.clone(), p.clone().sub(c).normalize(), 0.3, d - 0.35); if (!rc.intersectObjects(occ, false).length) free++; } return free; },
 base(x, y, finger) { const nx = window.__nx, it = nx.interaction, v = it.projectView(); return nx.picker.pickGrid(v, innerWidth, innerHeight, x, y, { tolPx: finger ? 26 : 16, minHitPx: finger ? 4 : 3, filter: i => nx.instances.visibleSeat(i), out: {} }); } }; 0`);
const views = [
 ['W-L15', `window.__nx.focusSeat(window.__nx.store.ids.findIndex((id,i)=>window.__nx.store.sectors[window.__nx.store.sector[i]]==='west' && id.startsWith('L-15') && Math.abs(window.__nx.store.x[i])<8), ${mobile ? 36 : 30})`],
 ['E-L14', `window.__nx.focusSeat(window.__nx.store.ids.findIndex((id,i)=>window.__nx.store.sectors[window.__nx.store.sector[i]]==='east' && id.startsWith('L-14') && Math.abs(window.__nx.store.x[i])<8), ${mobile ? 36 : 30})`],
 ['N-L16', `window.__nx.focusSeat(window.__nx.store.ids.findIndex((id,i)=>window.__nx.store.sectors[window.__nx.store.sector[i]]==='north' && id.startsWith('L-16') && Math.abs(window.__nx.store.z[i])<8), ${mobile ? 36 : 30})`],
 ['S-L15', `window.__nx.focusSeat(window.__nx.store.ids.findIndex((id,i)=>window.__nx.store.sectors[window.__nx.store.sector[i]]==='south' && id.startsWith('L-15') && Math.abs(window.__nx.store.z[i])<8), ${mobile ? 36 : 30})`],
 ['SB-NE-U', `window.__nx.focusSeat(window.__nx.store.ids.findIndex((id,i)=>id.startsWith('U-08') && window.__nx.store.x[i]>55 && window.__nx.store.z[i]>45), ${mobile ? 40 : 34})`],
 ['low-E-under', `window.__nx.nxCam.fly({ position: new window.__nx.THREE.Vector3(10, 7, 28), target: new window.__nx.THREE.Vector3(10, 9, 62), fov: 50 }, { duration: 0.5 })`],
 ['low-W-under', `window.__nx.nxCam.fly({ position: new window.__nx.THREE.Vector3(-20, 9, -30), target: new window.__nx.THREE.Vector3(-20, 9, -62), fov: 50 }, { duration: 0.5 })`],
 ['top', `window.__nx.nxCam.fly({ position: new window.__nx.THREE.Vector3(0, 175, 2), target: new window.__nx.THREE.Vector3(0, 0, 0), fov: 50 }, { duration: 0.5 })`],
 ['outside-low', `window.__nx.nxCam.fly({ position: new window.__nx.THREE.Vector3(-150, 35, 20), target: new window.__nx.THREE.Vector3(0, 8, 0), fov: 50 }, { duration: 0.5 })`],
 ['hero', `window.__nx.nxCam.goHome({ instant: true })`],
];
const only = (process.argv.find(a => a.startsWith('--views=')) ?? '').slice(8).split(',').filter(Boolean); const res = {};
for (const [tag, cmd] of views.filter(v => !only.length || only.includes(v[0]))) {
  await ev(`window.__nx.selection.clear(); window.__nx.nxCam.goHome({ instant: true }); 0`); await settle(page); await sleep(300);
  if (tag !== 'hero') { await ev(`${cmd}; 0`); await settle(page, 15000); } await sleep(700);
  const cl = await ev(`(() => { const nx = window.__nx, s = nx.store, q = window.__q3, out = { vis: [], hid: [], part: 0, culledVisible: 0 }; const W = innerWidth, H = innerHeight;
    for (let i = 0; i < s.count; i++) { if (s.status[i] !== 0) continue; const p = nx.project(i); if (p.z >= 1 || p.x < 30 || p.x > W - 30 || p.y < 100 || p.y > H - ${mobile ? 260 : 120}) continue;
      const f = q.truth(i); if (f >= 4) { if (!nx.instances.visibleSeat(i)) out.culledVisible++; out.vis.push([i, p.x, p.y]); } else if (f === 0) out.hid.push([i, p.x, p.y]); else out.part++; } return out; })()`);
  // exhaustive API-level pick on all candidates (capped)
  const ex = await ev(`(() => { const nx = window.__nx, it = nx.interaction, q = window.__q3, fin = ${mobile}; const V = ${JSON.stringify(cl.vis)}, Hh = ${JSON.stringify(cl.hid)}; const step = a => Math.max(1, Math.floor(a.length / 600));
    let vOk = 0, vWrong = 0, vNone = 0, vN = 0, regress = 0, regEx = [], hSel = 0, hN = 0, hEx = []; const t0 = performance.now();
    for (let k = 0; k < V.length; k += step(V)) { const [i, x, y] = V[k]; vN++; const r = it.pick(x, y, { finger: fin }); const b = q.base(x, y, fin); if (r.kind === 'seat' && r.index === i) vOk++; else if (r.kind === 'seat') vWrong++; else vNone++; if (b.index === i && b.kind === 'seat' && !(r.kind === 'seat' && r.index === i)) { regress++; if (regEx.length < 8) regEx.push([nx.store.ids[i], r.kind, r.index >= 0 ? nx.store.ids[r.index] : null]); } }
    for (let k = 0; k < Hh.length; k += step(Hh)) { const [i, x, y] = Hh[k]; hN++; const r = it.pick(x, y, { finger: fin }); if (r.kind === 'seat' && r.index === i) { hSel++; if (hEx.length < 8) hEx.push(nx.store.ids[i]); } }
    return { vN, vOk, vWrong, vNone, regressVsNoOcclusion: regress, regEx, hN, hiddenPicked: hSel, hEx, ms: Math.round(performance.now() - t0) }; })()`);
  // real input sample
  const pickN = (a, n) => a.filter((_, k) => k % Math.max(1, Math.floor(a.length / n)) === 0).slice(0, n);
  let rv = { n: 0, ok: 0, wrong: 0, none: 0, zoom: 0 }, rh = { n: 0, sel: 0, hover: 0, ex: [] };
  const camKey = () => ev(`window.__nx.camera.position.toArray().map(v=>v.toFixed(2)).join()`); const cam0 = await camKey();
  for (const [i, x, y] of pickN(cl.vis, 12)) { await ev(`window.__nx.selection.clear(); 0`); await tap(x, y); const s = await ev(`window.__nx.selection.list()`); rv.n++; if (s.length === 1 && s[0] === i) rv.ok++; else if (s.length) rv.wrong++; else if ((await camKey()) !== cam0) { rv.zoom++; await ev(`${tag === 'hero' ? 'window.__nx.nxCam.goHome({instant:true})' : cmd}; 0`); await settle(page, 15000); } else rv.none++; }
  for (const [i, x, y] of pickN(cl.hid, 12)) { await ev(`window.__nx.selection.clear(); 0`); if (!mobile) { await mouse('mouseMoved', x, y); await sleep(120); if ((await ev(`window.__nx.interaction.hover`)) === i) rh.hover++; } if ((await camKey()) !== cam0) break; await tap(x, y); const s = await ev(`window.__nx.selection.list()`); rh.n++; if (s.includes(i)) { rh.sel++; rh.ex.push(await ev(`window.__nx.store.ids[${i}]`)); } if ((await camKey()) !== cam0) { await ev(`${tag === 'hero' ? 'window.__nx.nxCam.goHome({instant:true})' : cmd}; 0`); await settle(page, 15000); } }
  await ev(`window.__nx.selection.clear(); 0`); await page.shot(`${OUT}/${T}-${tag}.jpg`, 80);
  res[tag] = { cands: { visible: cl.vis.length, hidden: cl.hid.length, partial: cl.part, culledButClearlyVisible: cl.culledVisible }, api: ex, realVisible: rv, realHidden: rh };
  console.log(tag, JSON.stringify(res[tag]));
}
res.errors = errors(); writeFileSync(`${OUT}/pick3-${T}-${only.join('_') || 'all'}.json`, JSON.stringify(res, null, 1)); await page.close(); process.exit(0);
