// Section probe at the middle of a straight side: vertical rays at horizontal offsets in front of / behind seats of rows 14..16 to map the solids' top surfaces
import { openNx } from './nx-lib.mjs';
const { page } = await openNx({ uncapped: false });
const out = await page.evaluate(`(() => { const nx = window.__nx, s = nx.store, T = nx.THREE, rc = new T.Raycaster(); const o = {};
  const find = (row, axis) => { let best = -1, bd = 1e9; for (let i = 0; i < s.count; i++) { if (!s.ids[i].startsWith('L-' + String(row).padStart(2,'0') + '-')) continue; const d = axis === 'z' ? Math.abs(s.x[i]) + (s.z[i] > 0 ? 0 : 1e6) : Math.abs(s.z[i]) + (s.x[i] > 0 ? 0 : 1e6); if (d < bd) { bd = d; best = i; } } return best; };
  for (const axis of ['z', 'x']) for (const row of [14, 15, 16]) { const i = find(row, axis); const p = new T.Vector3(s.x[i], 0, s.z[i]); const dir = axis === 'z' ? new T.Vector3(0, 0, -1) : new T.Vector3(-1, 0, 0); const prof = [];
    for (let d = -6; d <= 6; d += 0.5) { const q = p.clone().addScaledVector(dir, d); rc.set(new T.Vector3(q.x, 16, q.z), new T.Vector3(0, -1, 0)); const h = rc.intersectObjects(nx.sight, false).filter(h => /stand_body|lower_rake|mezz|upper_stand|rear_wall/.test(h.object.name)).slice(0, 3).map(h => h.object.name.replace(/STRUCT_|ARCH_/, '').slice(0, 11) + ':' + h.point.y.toFixed(2)); prof.push(d + '=' + h.join('|')); }
    o[axis + row] = { id: s.ids[i], pos: [+p.x.toFixed(2), +p.z.toFixed(2)], floor: +s.floorY[i].toFixed(2), eye: +nx.nxCam.eyeOf(i).position.y.toFixed(2), prof }; }
  return JSON.stringify(o); })()`);
const o = JSON.parse(out); for (const [k, v] of Object.entries(o)) { console.log(k, v.id, v.pos, 'floor', v.floor, 'eye', v.eye); console.log('   ' + v.prof.join('  ')); }
await page.close();
