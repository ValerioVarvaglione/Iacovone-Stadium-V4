// R3 UX: DETERMINISTIC kinematics of every planned flight (synthetic 240 Hz clock, no rendering: independent of machine load) for each profile.
// Usage: node --experimental-websocket scripts/v10r3-ux/kin.mjs [--out dir]  ->  docs/v10/r3/ux/kin/<profile>.json (per-transition series + metrics)
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
import { open, sleep, stats, kinematics } from './lib.mjs';
const args = process.argv.slice(2), opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d), only = opt('--profiles', 'fast,smooth,cinematic').split(',');
const here = dirname(fileURLToPath(import.meta.url)), out = resolve(opt('--out', resolve(here, '../../../../docs/v10/r3/ux/kin'))); await mkdir(out, { recursive: true });
// [label, from key, to key, setup (instant go) ]
const S = 'west';
const T = [
  ['01 Esterno → Settore', 'explore', 'overview', `a.go('explore',{instant:true})`],
  ['02 Settore → Anello', 'overview', 'focus', `a.go('sector',{instant:true})`],
  ['03 Anello → Area', 'focus', 'drawer', `a.go('sector',{sector:'${S}',instant:true})`],
  ['04 Area → Anteprima dal posto', 'drawer', 'eye', `a.go('seats',{sector:'${S}',instant:true})`],
  ['06 Anteprima → Area', 'eye', 'drawer', `a.go('seats',{sector:'${S}',view:'preview',instant:true})`],
  ['07 Area → Anello', 'drawer', 'focus', `a.go('seats',{sector:'${S}',instant:true})`],
  ['08 Anello → Settore', 'focus', 'overview', `a.go('sector',{sector:'${S}',instant:true})`],
  ['09 Settore → Esterno', 'overview', 'explore', `a.go('sector',{instant:true})`],
  ['10 Esterno → Anteprima (diretto)', 'explore', 'eye', `a.go('explore',{instant:true})`],
  ['11 Anteprima → Esterno (ritorno)', 'eye', 'explore', `a.go('seats',{sector:'${S}',view:'preview',instant:true})`],
  ['12 Anello → Esterno', 'focus', 'explore', `a.go('sector',{sector:'${S}',instant:true})`],
  ['13 Esterno → Anello (diretto)', 'explore', 'focus', `a.go('explore',{instant:true})`],
];
const summary = {};
for (const profile of only) {
  let session = await open({ profile }); const res = [];
  for (const [label, from, to, setup] of T) {
    let k = null;
    for (let attempt = 0; attempt < 4 && !k; attempt++) {
      const r = await session.page.evaluate(`(async () => { const a = window.__iacovone; ${setup}; a.director.cancel(); await new Promise(r => setTimeout(r, 350)); return JSON.stringify(a.kin('${from}', '${to}', { sector: '${S}', hz: 240 })); })()`);
      if (typeof r === 'string') k = JSON.parse(r); else { console.log('page reloaded by the dev server (another agent saved a file): re-opening'); try { await session.page.close(); } catch {} session = await open({ profile }); }
    }
    if (!k) throw new Error('kin failed for ' + label);
    const frames = k.rows.map(x => ({ ts: x.t, p: x.p, q: x.q, tg: x.tg, fov: x.fov }));
    if (frames.length < 5) { res.push({ label, from, to, plannedMs: Math.round(k.plannedMs), stats: null, note: 'no flight: the camera is already on the destination pose' }); console.log(profile.padEnd(9), label.padEnd(34), 'NO FLIGHT (already on the pose)'); continue; }
    const st = stats(frames, kinematics(frames));
    const keep = frames.filter((_, i) => i % 4 === 0).map(f => ({ ts: +f.ts.toFixed(2), p: f.p.map(v => +v.toFixed(3)), q: f.q.map(v => +v.toFixed(9)), tg: f.tg.map(v => +v.toFixed(3)), fov: +f.fov.toFixed(3) }));
    res.push({ label, from, to, plannedMs: Math.round(k.plannedMs), stats: st, frames60: keep }); console.log(profile.padEnd(9), label.padEnd(34), JSON.stringify({ plannedMs: Math.round(k.plannedMs), peakV: st.peakSpeed, peakOverMean: st.peakOverMean, peakAngDegS: st.peakAngDegS, peakAccel: st.peakAccel, startPct: st.startSpeedPct, endPct: st.endSpeedPct }));
  }
  await writeFile(resolve(out, `${profile}.json`), JSON.stringify({ ...session.header, profile, transitions: res })); summary[profile] = res.map(r => r.stats); await session.page.close();
}
