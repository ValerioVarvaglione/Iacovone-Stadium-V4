// Every seat: is its eye / body point inside a closed solid of the model? (odd number of ray crossings up AND down) -> "buried" seats must be 0.
import { openNx } from './nx-lib.mjs'; import { writeFileSync } from 'node:fs';
const { page } = await openNx({ uncapped: false }); const out = process.argv[2];
const r = JSON.parse(await page.evaluate(`(() => { const nx = window.__nx, s = nx.store, T = nx.THREE, rc = new T.Raycaster(); const bad = []; const up = new T.Vector3(0, 1, 0), dn = new T.Vector3(0, -1, 0); const solids = nx.sight.filter(o => /STRUCT_|stand_body|slab|wedge|wall|FOUND/i.test(o.name));
  for (let i = 0; i < s.count; i++) { const p = new T.Vector3(s.x[i], s.floorY[i] + 0.9, s.z[i]); let inside = false; for (const d of [up, dn]) { rc.set(p, d); rc.far = 40; const n = rc.intersectObjects(solids, false).length; if (n % 2 === 1) inside = true; } if (inside) bad.push(s.ids[i]); }
  return JSON.stringify({ seats: s.count, buried: bad.length, sample: bad.slice(0, 12) }); })()`));
console.log(JSON.stringify(r)); if (out) writeFileSync(out, JSON.stringify(r, null, 1)); await page.close();
