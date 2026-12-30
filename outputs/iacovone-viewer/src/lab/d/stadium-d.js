// NX-3.3 · Variant D geometry. The corrected building of NX-3.2 (src/lab/stadium-real.js, used by A, B and C) is reused as it is; here only: parts replaced, parts added. Seats, steps, roof line and openings do not move.
// Evidence of every added part: docs/nx3-3/GEOMETRIA_D.md
import { EXACT as Math } from '../../exact.js';
import * as THREE from 'three';
import { buildStadiumReal, REAL, STATIONS, ring, strip, Mesh3, Tubes, OPENINGS } from '../stadium-real.js';
const { halfX: HX, halfZ: HZ, lower: L, upper: U } = REAL, F = L.front, FZ = HZ - F, FX = HX - F, { VIP } = OPENINGS;

export function buildStadiumD() {
  const { root } = buildStadiumReal(), lampSpots = root.userData.lamps; root.name = 'D_STADIUM'; const by = n => root.children.find(o => o.name === n), drop = n => { const o = by(n); o.geometry.dispose(); o.removeFromParent(); };
  const mat = (name, o) => Object.assign(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o }), { name }), put = (name, g, m) => { const o = new THREE.Mesh(g, m); o.name = name; o.matrixAutoUpdate = false; root.add(o); return o; };
  for (const n of ['LAB_roof_joints', 'LAB_roof_gutter', 'V10SB_display', 'V10SB_cabinet', 'LAB_apron', 'FOUND_podium_slab', 'LAB_front_rail', 'V10I_roof_underside', 'LAB_site_lamps'].filter(by)) drop(n);
  const dark = by('LAB_concourse_back').material, concrete = by('ARCH_lower_rake').material, white = by('V10I_front_wall').material, rail = by('LAB_upper_rail').material;

  /* roof: joints and gutter as thin as in the drone photographs (about 25 cm wide, low) */
  { const M = new Mesh3(), flat = (a, b, w) => { const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2; M.quad([a[0] - nx, a[1], a[2] - nz], [a[0] + nx, a[1], a[2] + nz], [b[0] + nx, b[1], b[2] + nz], [b[0] - nx, b[1], b[2] - nz]); };
    const R = ring(1.6); for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length]; flat([a[0], 20.27, a[1]], [b[0], 20.27, b[1]], 0.2); }
    const P = [[1.6, 20.26], [9, 21.61], [18, 23.26], [26.4, 24.80]], rib = f => { for (let i = 0; i < 3; i++) flat(f(P[i]), f(P[i + 1]), 0.26); }; for (const x of [60, -4, -59]) for (const s of [1, -1]) rib(([d, y]) => [x, y, s * (HZ - d)]); for (const s of [1, -1]) rib(([d, y]) => [s * (HX - d), y, -6]);
    put('LAB_roof_joints', M.geo(), mat('D_joint', { color: 0x4a5157, roughness: 0.8 })); }

  /* soffit: same surface as NX-3.2, finer grid (the baked light needs it) */
  { const P = [[REAL.lip.d - 0.05, REAL.lip.y - 0.35], [18, 22.85], [9, 21.2], [0.4, 19.6], [-2.2, 18.7]], Q = [], M = new Mesh3(); for (let i = 0; i + 1 < P.length; i++) { const k = i < 3 ? 6 : 2; for (let j = 0; j < k; j++) Q.push([P[i][0] + (P[i + 1][0] - P[i][0]) * j / k, P[i][1] + (P[i + 1][1] - P[i][1]) * j / k]); } Q.push(P[4]); const n = STATIONS, pos = [], uv = [], idx = []; let v = 0; Q.forEach(([d, y], r) => { if (r) v += Math.hypot(d - Q[r - 1][0], y - Q[r - 1][1]); let a = 0; const R = ring(d); for (let i = 0; i <= n; i++) { const q = R[i % n]; if (i) a += Math.hypot(q[0] - R[i - 1][0], q[1] - R[i - 1][1]); pos.push(q[0], y, q[1]); uv.push(a, v); } });
    for (let r = 0; r + 1 < Q.length; r++) for (let i = 0; i < n; i++) { const a = r * (n + 1) + i; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } void M; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); g.userData.grid = [Q.length, n + 1]; put('V10I_roof_underside', g, mat('D_soffit', { color: 0xc2c4c4, roughness: 0.75 })); }

  /* players' tunnel in the middle of the west stand: side walls, lintel, short lit corridor. Position and width from the seating plan (D01) and photo 8; the inside is not documented and stays plain */
  { const W = new Mesh3(), B = new Mesh3(), D = new Mesh3(), zf = -FZ, zb = zf - L.depth * 5; for (const s of [1, -1]) { W.box(s * 2.75, 1.75, (zf + 1.8 + zb) / 2, 0.24, 3.5, Math.abs(zf + 1.8 - zb)); W.box(s * 1.95, 1.4, zb, 1.4, 2.8, 0.24); D.box(s * 1.32, 1.2, zb - 3.4, 0.12, 2.4, 6.6); } W.box(0, 3.1, zb, 5.3, 1.0, 0.24); D.box(0, 2.45, zb - 3.4, 2.7, 0.12, 6.6); D.box(0, 1.2, zb - 6.7, 2.7, 2.4, 0.12); B.box(0, 0.05, (zf + 1.8 + zb) / 2 - 3.3, 2.6, 0.06, 11.8); put('D_tunnel_walls', W.geo(), white); put('D_tunnel_inner', D.geo(), dark); put('D_tunnel_floor', B.geo(), mat('D_tunnel_blue', { color: 0x1c4aa8 })); }
  /* trusses: the real tubes are visibly thicker than in NX-3.2 (video from the pitch): 4.5 cm more on every side. ESTIMATED */
  { const g = by('V10I_truss_main').geometry, P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) + N.getX(i) * 0.045, P.getY(i) + N.getY(i) * 0.045, P.getZ(i) + N.getZ(i) * 0.045); }
  /* purlins under the roof sheets: the dark, dense grid seen from the pitch (video, 0:00 and 0:16). Spacing ESTIMATED 2.7 m */
  { const T = new Tubes(4); for (let d = 1.6; d < 26; d += 2.7) { const y = d > 9 ? d > 18 ? 22.85 + (d - 18) * 0.180 : 21.2 + (d - 9) * 0.183 : 19.6 + (d - 0.4) * 0.186, R = ring(d); for (let i = 0; i < R.length; i += 2) { const p = R[i], q = R[(i + 2) % R.length]; T.add([p[0], y - 0.16, p[1]], [q[0], y - 0.16, q[1]], 0.075); } } put('D_purlins', T.geo(), by('V10I_truss_main').material); }

  /* front rail: posts every 2 m, two bars; glass on the west side only (photo 8) */
  { const T = new Tubes(6), G = new Mesh3(), R = ring(29.2), n = R.length; let acc = 0; for (let i = 0; i < n; i++) { const a = R[i], b = R[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-3) continue; if (VIP(a[2], a[0]) && Math.abs((a[0] + b[0]) / 2) < 2.6) continue; const west = a[2] === 'W';
      T.add([a[0], 2.2, a[1]], [b[0], 2.2, b[1]], 0.024); if (!west) for (const y of [1.6, 1.9]) T.add([a[0], y, a[1]], [b[0], y, b[1]], 0.012); else G.quad([a[0], 1.36, a[1]], [b[0], 1.36, b[1]], [b[0], 2.14, b[1]], [a[0], 2.14, a[1]]);
      for (; acc < l; acc += 2) { const t = acc / l, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; T.add([x, 1.3, z], [x, 2.2, z], 0.02); } acc -= l; } put('LAB_front_rail', T.geo(), rail); put('D_glass', G.geo(), mat('D_glass', { color: 0xbfd0d6, roughness: 0.08, transparent: true, opacity: 0.16, depthWrite: false })); }

  /* aisles: the intermediate step between two rows (rows rise 40 cm: every stand has one) */
  { const M = new Mesh3(), step = (x, z, yaw, y, h, d, w) => { const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, v) => [x + u * c + v * s, z - u * s + v * c], a = P(-w / 2, 0), b = P(w / 2, 0), e = P(w / 2, d), f = P(-w / 2, d); M.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]], [0, 0], [w, 0], [w, h], [0, h]); M.quad([a[0], y + h, a[1]], [b[0], y + h, b[1]], [e[0], y + h, e[1]], [f[0], y + h, f[1]], [0, 0], [w, 0], [w, d], [0, d]); };
    const tier = (T, list, half, first, side) => { for (const c of list) for (const k of [-1, 1]) for (let r = 1; r < T.rows; r++) { const s = c + k * (half + 0.62), d = T.front - T.depth * r + T.depth * 0.45, y = T.y0 + T.rise * (r - 1), w = 1.05, dd = T.depth * 0.45; if (side === 'W' && T === L && Math.abs(s) < 19.6) continue; if (T === U && (side === 'E' && Math.abs(s) > 67 || (side === 'N' || side === 'S') && s > 28)) continue;
        if (side === 'E') step(s, HZ - d, 0, y, T.rise / 2, dd, w); else if (side === 'W') step(s, -(HZ - d), Math.PI, y, T.rise / 2, dd, w); else if (side === 'N') step(HX - d, s, Math.PI / 2, y, T.rise / 2, dd, w); else step(-(HX - d), s, -Math.PI / 2, y, T.rise / 2, dd, w); } void first; };
    for (const s of ['E', 'W']) { tier(L, REAL.lowerVomX, 2.75, 0, s); tier(U, REAL.stairsX, 3.1, 0, s); } for (const s of ['N', 'S']) { tier(L, REAL.lowerVomZ, 2.75, 0, s); tier(U, REAL.stairsZ, 3.1, 0, s); } put('ARCH_aisle_steps', M.geo(), concrete); }

  /* team benches: recessed at the sides of the tunnel, curved clear canopy with a dark red front edge, padded red and black seats (video from the pitch, 0:02 and 0:20). Length estimated from the seats counted in the video */
  { const S = new Mesh3(), K = new Mesh3(), C = new Mesh3(), E = new Mesh3(), T = new Tubes(6), z0 = -FZ + 1.75; for (const s of [1, -1]) { const x0 = s * 5.2, n = 18, w = 0.62, len = n * w, xm = x0 + s * len / 2; S.box(xm, 0.08, z0 + 0.95, len + 0.8, 0.16, 2.0);
      for (let i = 0; i < n; i++) { const x = x0 + s * (i + 0.5) * w; K.box(x, 0.32, z0 + 0.55, 0.1, 0.34, 0.3); E.box(x, 0.56, z0 + 0.62, 0.5, 0.12, 0.5); E.box(x, 0.98, z0 + 0.36, 0.42, 0.72, 0.1); K.box(x - 0.23, 0.95, z0 + 0.37, 0.07, 0.66, 0.14); K.box(x + 0.23, 0.95, z0 + 0.37, 0.07, 0.66, 0.14); K.box(x, 1.42, z0 + 0.36, 0.26, 0.18, 0.12); }
      const arc = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI * 0.56; arc.push([z0 + 0.1 + Math.sin(a) * 1.75, 0.55 + (1 - Math.cos(a)) * 0 + 1.65 * Math.sin(Math.min(Math.PI / 2, a + 0.35))]); } const xa = x0 - s * 0.3, xb = x0 + s * (len + 0.3); for (let i = 0; i < 8; i++) C.quad([xa, arc[i][1], arc[i][0]], [xb, arc[i][1], arc[i][0]], [xb, arc[i + 1][1], arc[i + 1][0]], [xa, arc[i + 1][1], arc[i + 1][0]]);
      for (let k = 0; k <= 5; k++) { const x = xa + (xb - xa) * k / 5; for (let i = 0; i < 8; i++) T.add([x, arc[i][1], arc[i][0]], [x, arc[i + 1][1], arc[i + 1][0]], 0.025); } E.box((xa + xb) / 2, arc[8][1] + 0.02, arc[8][0], Math.abs(xb - xa), 0.12, 0.1); for (const x of [xa, xb]) T.add([x, 0.1, arc[8][0]], [x, arc[8][1], arc[8][0]], 0.03); }
    put('D_bench_base', S.geo(), white); put('D_bench_black', K.geo(), mat('D_black_plastic', { color: 0x17181b, roughness: 0.5 })); put('D_bench_red', E.geo(), mat('D_red_pad', { color: 0xa5142c, roughness: 0.6 })); put('D_bench_canopy', C.geo(), mat('D_canopy', { color: 0xdfe6ea, roughness: 0.15, transparent: true, opacity: 0.22, depthWrite: false })); put('D_bench_steel', T.geo(), rail); }

  /* screens: 16 × 8 m face made of 1 m LED cabinets, frame and brackets; content drawn in screen-art.js */
  { const face = new Mesh3(), box = new Mesh3(), T = new Tubes(4); for (const sx of [1, -1]) { const cx = sx * 72.5, cz = 47.4, yaw = Math.atan2(-cx, -cz), n = [Math.sin(yaw), Math.cos(yaw)], r = [Math.cos(yaw), -Math.sin(yaw)], P = (u, v, w) => [cx + r[0] * u + n[0] * w, 14.2 + v, cz + r[1] * u + n[1] * w], bar = (u0, v0, u1, v1) => { const c = P((u0 + u1) / 2, (v0 + v1) / 2, 0.12); box.box(...c, Math.abs(u1 - u0) || 0.3, Math.abs(v1 - v0) || 0.3, 0.5, yaw); };
      box.box(...P(0, 0, -0.35), 16.2, 8.2, 0.5, yaw); bar(-8.3, 4.15, 8.3, 4.15); bar(-8.3, -4.15, 8.3, -4.15); bar(-8.15, -4, -8.15, 4); bar(8.15, -4, 8.15, 4); face.quad(P(-8, -4, 0.06), P(8, -4, 0.06), P(8, 4, 0.06), P(-8, 4, 0.06), [0, 0], [1, 0], [1, 1], [0, 1]);
      for (const u of [-6, -2, 2, 6]) { T.add(P(u, 4.2, -0.5), P(u, 6.6, -1.6), 0.07); T.add(P(u, -4.2, -0.5), P(u, -5.2, -1.4), 0.07); } } put('V10SB_cabinet', box.geo(), dark); put('V10SB_brackets', T.geo(), rail); put('V10SB_display', face.geo(), mat('D_screen', { color: 0x05080f, roughness: 0.35 })); }
  root.traverse(o => { if (o.isMesh) { o.matrixAutoUpdate = false; o.updateMatrix(); } });
  return { root, lampSpots };
}
/** natural grass, half length and half width: measured on the drone frame at second 18 with the homography of the pitch lines (residual 0.1 m); west edge in shadow, taken as symmetric. docs/nx3-3/GEOMETRIA_D.md */
export const GRASS = { x: 55.2, z: 35.6 };
export { FX, FZ };
