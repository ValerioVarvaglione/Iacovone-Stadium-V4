import { openNx, settle } from '/Users/valerio/Desktop/Iacovone/02-Worktrees/Iacovone-Next/outputs/iacovone-viewer/scripts/next/nx-lib.mjs';
import { sleep } from '/Users/valerio/Desktop/Iacovone/02-Worktrees/Iacovone-Next/outputs/iacovone-viewer/scripts/v9/cdp.mjs';
import { writeFileSync, readFileSync } from 'node:fs';
const OUT = '/private/tmp/claude-501/pg/qa3r';
const { page, errors } = await openNx({ uncapped: false }); const ev = e => page.evaluate(e);
await ev(`window.__q3 = {
 blocked(i) { const nx = window.__nx, T = nx.THREE, s = nx.store, eye = nx.nxCam.eyeOf(i).position; let n = 0; for (const x of [-48,-24,0,24,48]) for (const z of [-30,0,30]) { const to = new T.Vector3(x,1,z), d = eye.distanceTo(to); const rc = new T.Raycaster(eye, to.clone().sub(eye).normalize(), 0.05, d); if (rc.intersectObjects(nx.sight, false).length) n++; } return n; },
 grid() { const nx = window.__nx, T = nx.THREE, rc = new T.Raycaster(); const pe = nx.camera.position.y; let sb = 0, near = 0, other = 0, sky = 0, N = 0; const all = []; nx.scene.traverse(o => { if (o.isMesh && o.visible && !o.isInstancedMesh && !/truss|TRUSS/.test(o.name)) all.push(o); });
   for (let a = 0; a < 32; a++) for (let b = 0; b < 18; b++) { rc.setFromCamera(new T.Vector2((a + .5) / 32 * 2 - 1, (b + .5) / 18 * 2 - 1), nx.camera); rc.far = 500; const h = rc.intersectObjects(all, false)[0]; N++; if (!h) sky++; else if (/V10SB/.test(h.object.name)) sb++; else if (h.distance < 5) near++; else other++; }
   return { sbPct: Math.round(100 * sb / N), nearPct: Math.round(100 * near / N), skyPct: Math.round(100 * sky / N) }; },
 note() { return [...document.querySelectorAll('*')].filter(e => e.offsetParent && e.children.length === 0 && /coperto|limitata|stima|secondo anello/i.test(e.textContent)).map(e => e.textContent.trim())[0] ?? ''; },
 toast() { return [...document.querySelectorAll('.nx-toast')].map(e => e.textContent.trim() + (e.classList.contains('on') ? '[on]' : '')).join(' | '); } }; 0`);
const cands = await ev(`(() => { const nx = window.__nx, s = nx.store, out = []; for (let i = 0; i < s.count; i++) { if (s.tiers[s.tier[i]] !== 'U' || s.row[i] < 5) continue; if (window.__q3.blocked(i) > 0) out.push(i); } return out; })()`);
const st = await ev(`(() => { const s = window.__nx.store, by = {}; for (const i of ${JSON.stringify(cands)}) by[s.status[i]] = (by[s.status[i]] ?? 0) + 1; return by; })()`);
console.log('cands', cands.length, JSON.stringify(st));
const prev = JSON.parse(readFileSync('/private/tmp/claude-501/qa2/sbcov.json', 'utf8')).res.map(r => r.id);
const ids = await ev(`${JSON.stringify(prev)}.map(id => window.__nx.store.indexOf(id))`);
// good seats sample: spread over all tiers/sectors, excluding candidates
const good = await ev(`(() => { const s = window.__nx.store, c = new Set(${JSON.stringify(cands)}), o = []; for (let i = 11; i < s.count; i += 263) if (!c.has(i)) o.push(i); return o; })()`);
const under = await ev(`(() => { const s = window.__nx.store, o = []; for (let i = 5; i < s.count; i += 97) if (s.tiers[s.tier[i]] === 'L' && s.row[i] >= 14) o.push(i); return o.slice(0, 24); })()`);
const res = { prev: [], good: [], under: [] };
async function probe(i, bucket) {
  await ev(`window.__nx.exitSeat(); window.__nx.selection.clear(); 0`); await settle(page); 
  const t = await ev(`(() => { const t0 = performance.now(); window.__nx.enterSeat(${i}); return performance.now() - t0; })()`); await settle(page, 15000); await sleep(300);
  const g = await ev(`window.__q3.grid()`); const r = await ev(`({ id: window.__nx.store.ids[${i}], st: window.__nx.store.status[${i}], name: window.__nx.shell.seatName(${i}), cover: Math.round(100 * window.__nx.lastView.cover), blocked: window.__nx.lastView.blocked, note: window.__q3.note() })`);
  await ev(`window.__nx.exitSeat(); 0`); await settle(page);
  // selection-time warning (explore mode)
  let selWarn = null, selMs = null; if (r.st === 0) { const o = await ev(`(() => { document.querySelectorAll(".nx-toast").forEach(e => { e.textContent = ""; e.classList.remove("on"); }); const t0 = performance.now(); window.__nx.toggleSeat(${i}); const ms = performance.now() - t0; return { ms, toast: window.__q3.toast() }; })()`); selWarn = o.toast; selMs = Math.round(o.ms); await ev(`window.__nx.selection.clear(); 0`); }
  const row = { ...r, ...g, enterMs: Math.round(t), selMs, selWarn }; res[bucket].push(row); console.log(bucket, JSON.stringify(row)); return row;
}
for (const i of ids) await probe(i, 'prev');
for (const i of good.slice(0, 40)) await probe(i, 'good');
for (const i of under) await probe(i, 'under');
// screenshots of 3 cases
for (const [id, tag] of [['U-06-0011', 'sb-heavy'], ['U-08-0007', 'sb-light'], [res.under.find(r => /secondo anello/.test(r.note))?.id ?? 'L-15-0088', 'under']]) { await ev(`window.__nx.enterSeat(window.__nx.store.indexOf('${id}')); 0`); await settle(page, 15000); await sleep(500); await page.shot(`${OUT}/sb-${tag}-${id}.jpg`, 85); await ev(`window.__nx.exitSeat(); 0`); await settle(page); }
writeFileSync(`${OUT}/sbcov3.json`, JSON.stringify({ total: cands.length, byStatus: st, ...res, errors: errors() }, null, 1)); await page.close(); process.exit(0);
