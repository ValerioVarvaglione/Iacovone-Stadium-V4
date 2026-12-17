// Probe: for sample seats in rows 13..16 (0-based) of the lower ring, report floor, eye and the first solids hit by rays (down, toward pitch, outward)
import { openNx } from './nx-lib.mjs';
const { page } = await openNx({ uncapped: false }); const ev = e => page.evaluate(e);
const out = await ev(`(() => { const nx = window.__nx, s = nx.store, T = nx.THREE, rc = new T.Raycaster(); const res = [];
  const pick = (row, sectorName) => { for (let i = 0; i < s.count; i++) if (s.ids[i].startsWith('L-' + String(row).padStart(2,'0') + '-') && s.sectorName(i) === sectorName) { const k = i + 25; if (s.ids[k]?.startsWith('L-' + String(row).padStart(2,'0'))) return k; } return -1; };
  const hits = (o, d, far = 60) => { rc.set(o, d.clone().normalize()); rc.near = 0; rc.far = far; return rc.intersectObjects(nx.sight, false).slice(0, 4).map(h => h.object.name + '@' + h.distance.toFixed(2) + (h.point ? '(y' + h.point.y.toFixed(2) + ')' : '')); };
  for (const sec of [...new Set(Array.from({length: s.count}, (_, i) => s.sectorName(i)))]) for (const row of [12, 13, 14, 15, 16]) { const i = pick(row, sec); if (i < 0) continue; const eye = nx.nxCam.eyeOf(i).position.clone(); const fl = s.floorY[i]; const pitchDir = new T.Vector3(-eye.x, 0, -eye.z).normalize(); const toPitch = new T.Vector3(0, 1, 0).sub(eye);
    res.push({ sec, id: s.ids[i], x: +eye.x.toFixed(1), z: +eye.z.toFixed(1), floor: +fl.toFixed(2), eyeY: +eye.y.toFixed(2), down: hits(eye, new T.Vector3(0,-1,0), 12), toPitch: hits(eye, toPitch), horizOut: hits(eye, pitchDir.clone().negate(), 6) }); }
  return JSON.stringify(res); })()`);
for (const r of JSON.parse(out)) console.log(JSON.stringify(r));
await page.close();
