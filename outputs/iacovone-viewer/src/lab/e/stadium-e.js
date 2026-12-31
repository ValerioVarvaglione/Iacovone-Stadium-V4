// NX-3.4 · Variant E geometry: the building of variant D as it is (same roof, cladding, stands, seats) + details of the ground level, plus surfaces re-assigned. Evidence of each part: docs/nx3-4/INGRESSI.md
import { EXACT as Math } from '../../exact.js';
import * as THREE from 'three';
import { buildStadiumD } from '../d/stadium-d.js';
import { REAL, ring, Mesh3, Tubes } from '../stadium-real.js';
const { halfX: HX, halfZ: HZ } = REAL;
export { GRASS } from '../d/stadium-d.js';
export function buildStadiumE(options) {
  const { root, lampSpots } = buildStadiumD(options), by = n => root.children.find(o => o.name === n), surf = name => Object.assign(new THREE.MeshStandardMaterial(), { name }), put = (name, g, m) => { const o = new THREE.Mesh(g, surf(m)); o.name = name; o.matrixAutoUpdate = false; root.add(o); }; root.name = 'E_STADIUM';
  /* the wall behind the ground-floor columns is pale concrete, not a black void: photo 9 shows light slabs and walls between the columns. Same shape, other surface */
  /* two roof joints cross the twisted corner and came out of the sheet as a short black mark: lowered under it (same vertices, so the light files stay valid) */
  { const a = by('LAB_roof_joints').geometry.attributes.position; for (let i = 58 * 24; i < 60 * 24; i++) a.setY(i, a.getY(i) - 1.2); }
  /* a few triangles of the inner ceiling came out of the roof sheet at the twisted corners (a short black mark seen from outside): lowered under it. Same vertices, so the light files stay valid */
  { const g = by('V10I_roof_underside').geometry, a = g.attributes.position, seen = new Set(); for (const f of [6453, 7172, 7173, 5963, 6682, 6683, 6684]) for (let k = 0; k < 3; k++) { const v = g.index ? g.index.getX(f * 3 + k) : f * 3 + k; if (!seen.has(v)) { seen.add(v); a.setY(v, a.getY(v) - 0.5); } } }
  by('STRUCT_rear_wall').material = surf('E_back_wall');
  const stairs = [...REAL.stairsX.flatMap(x => [[x, -HZ, Math.PI], [x, HZ, 0]]), ...REAL.stairsZ.flatMap(z => [[HX, z, Math.PI / 2], [-HX, z, -Math.PI / 2]])], T = new Tubes(6), L = new Mesh3(), G = new Mesh3(), D = new Mesh3(), K = new Mesh3();
  const at = (cx, cz, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); return (u, v, y) => [cx + u * c + v * s, y, cz - u * s + v * c]; };
  for (const [cx, cz, yaw] of stairs) { const P = at(cx, cz, yaw), box = (M, u, y, v, sx, sy, sz) => { const q = P(u, v, y); M.box(q[0], q[1], q[2], sx, sy, sz, yaw); };
    for (const u of [-1.08, 1.08]) { for (const h of [0.55, 1.0]) T.add(P(u, 4.75, 0.17 + h), P(u, -1.05, 3.4 + h), h > 0.9 ? 0.028 : 0.016); for (let i = 0; i <= 6; i++) { const t = i / 6; T.add(P(u, 4.75 - 5.8 * t, 0.17 + 3.23 * t), P(u, 4.75 - 5.8 * t, 1.17 + 3.23 * t), 0.02); } T.add(P(u, 4.75, 1.17), P(u, 5.05, 1.17), 0.028); T.add(P(u, 5.05, 1.17), P(u, 5.05, 0.05), 0.022); }      // handrails: MEASURED position of the stairs, form ESTIMATED
    for (const u of [-1, 1]) { for (const h of [0.5, 1.0]) T.add(P(u * 1.2, -0.95, 3.4 + h), P(u * 2.55, -0.95, 3.4 + h), 0.02); T.add(P(u * 2.55, -0.95, 3.4), P(u * 2.55, -0.95, 4.4), 0.022); T.add(P(u * 1.9, -0.95, 3.4), P(u * 1.9, -0.95, 4.4), 0.016); }
    box(G, 0, 4.72, -0.86, 4.6, 0.42, 0.06);                                                 // plain blue band over the access: AESTHETIC, no number and no sector (nothing is documented)
    for (const u of [-1.5, 1.5]) box(L, u, 3.22, -1.9, 0.9, 0.05, 0.16); for (const u of [-1.7, 1.7]) box(L, u, 5.55, -2.9, 0.9, 0.05, 0.16); }
  /* ceiling fittings where the bake has its lamps (every 14 m); service doors on the rear wall: ESTIMATED */
  for (let x = -77; x <= 77; x += 14) for (const s of [1, -1]) { L.box(x, 5.42, s * 66.2, 1.3, 0.07, 0.18); T.add([x - 0.5, 5.44, s * 66.2], [x - 0.5, 6.2, s * 66.2], 0.01); T.add([x + 0.5, 5.44, s * 66.2], [x + 0.5, 6.2, s * 66.2], 0.01); } for (let z = -49; z <= 35; z += 14) for (const s of [1, -1]) L.box(s * 93, 5.42, z, 0.18, 0.07, 1.3);
  const wall = 12.8, near = (l, v) => l.some(q => Math.abs(q - v) < 4.6); for (let x = -61; x <= 61; x += 11) if (!near(REAL.stairsX, x)) for (const s of [1, -1]) { const z = s * (HZ - wall + 0.07); D.box(x, 1.15, z, 1.9, 2.3, 0.1); K.box(x, 2.36, z, 2.1, 0.1, 0.16); K.box(x, 1.15, z + s * 0.06, 0.03, 2.3, 0.02); }
  for (let z = -44; z <= 22; z += 11) if (!near(REAL.stairsZ, z)) for (const s of [1, -1]) { const x = s * (HX - wall + 0.07); D.box(x, 1.15, z, 0.1, 2.3, 1.9); K.box(x, 2.36, z, 0.16, 0.1, 2.1); }
  /* junction between cladding and structure: the steel edge that closes the lower rim, and the drip edge at the eave (photos 2, 9) */
  { const rim = (d, y, r) => { const R = ring(d); for (let i = 0; i < R.length; i += 1) { const a = R[i], b = R[(i + 1) % R.length]; T.add([a[0], y, a[1]], [b[0], y, b[1]], r); } }; rim(-1.78, 6.08, 0.07); }
  put('E_stair_rails', T.geo(), 'LAB_rail'); put('E_fittings', L.geo(), 'E_fitting'); put('E_access_band', G.geo(), 'E_sign'); put('E_doors', D.geo(), 'E_door'); put('E_door_frames', K.geo(), 'E_dark_metal');
  root.traverse(o => { if (o.isMesh) o.updateMatrix(); }); return { root, lampSpots };
}
