// NX-3.2 · Corrected stadium geometry, parametric. LAB ONLY: the product still uses the NX-2 model and its 15,512 seats, untouched.
// Sources, in order of trust (docs/nx3/GEOMETRIA.md): D04 = quoted west section (levels 24.60 / 16.10 / 9.70 / 8.08 / 7.95 / 1.20), D05 = structural roof plan (bay 5.50 m, 14+14+7+7 trusses, axes 195.3 × 142.0 m),
// D01 = seating plan, plus three calibrated photo cameras (photo 9, drone 18 s and 22 s) that agree with the drawings within about one metre.
// One rule builds everything: d = distance inward from the outer structural axis (metres). The same section runs along all four sides; corners differ: west convex, east re-entrant.
// Axes: north = +x, east = +z, y up from the pitch. Units: metres.
import { EXACT as Math } from '../exact.js';
import * as THREE from 'three';

export const REAL = Object.freeze({
  halfX: 97.65, halfZ: 71.0,                                                     // D05 outer structural axes
  lower: { rows: 17, front: 27.5, depth: 0.81, y0: 1.5, rise: 0.405 },            // D04
  upper: { rows: 11, front: 10.4, depth: 0.65, y0: 9.7, rise: 0.40 },             // D04
  lip: { d: 26.6, y: 24.75 }, eave: { d: 0.4, y: 20.0 }, seatPitch: 0.5,          // lip: D04; pitch: hypothesis (docs/nx3/CAPIENZA.md)
  skin: [[0.4, 20.0], [-0.6, 19.95], [-1.5, 19.7], [-2.35, 19.2], [-3.1, 18.55], [-3.7, 17.8], [-4.15, 16.9], [-4.42, 15.8], [-4.45, 14.6], [-4.2, 13.2], [-3.75, 11.7], [-3.2, 10.0], [-2.6, 8.3], [-1.8, 6.1]],   // D04 cladding profile, top to bottom
  top: [[26.4, 24.45], [22.1, 23.65], [16.7, 22.65], [11.35, 21.7], [5.9, 20.75], [0.65, 19.85]], bottom: [[22.4, 22.3], [19.2, 21.1], [14.0, 19.6], [8.7, 18.0], [3.5, 16.5]],                                   // D04 truss nodes
  trussX: [66, 60.5, 49.5, 38.5, 27.5, 16.5, 5.5, -5.5, -16.5, -27.5, -38.5, -49.5, -60.5, -66], trussZ: [30.3, 19.2, 8.3, -8.1, -19.2, -30.3, -40.6],                                                              // D05
  stairsX: [55, 32.5, 10.6, -12.2, -34.4, -56.6], stairsZ: [13.7, -13.7, -36], lowerVomX: [55, 27.5, 0, -27.5, -55], lowerVomZ: [14.4, -14.9, -30],                                                                // D01; west stairs also measured on photo 9
});
const { halfX: HX, halfZ: HZ } = REAL, F = REAL.lower.front, FX = HX - F, FZ = HZ - F, RT2 = Math.SQRT2;
const EC = [[68.6, HZ], [73.6, 63.2], [79.0, 55.0], [85.0, 47.0], [91.2, 40.2], [HX, 33.6]];                                                // outer line of the east corners (re-entrant), D01 / D05

/* ── plan: the ring line at distance d. Every line has the same stations, so any two lines make a clean strip ── */
const N = { long: 88, short: 58, west: 20, east: 14 };
const lerp = (a, b, t) => a + (b - a) * t, seg = (a, b, n, out, tag) => { for (let i = 0; i < n; i++) out.push([lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n), tag]); };
function catmull(P, t) { const n = P.length - 1, f = Math.min(n - 1e-6, t * n), i = Math.floor(f), u = f - i, g = k => P[Math.max(0, Math.min(n, k))], [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; return [0, 1].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); }
const cache = new Map();
/** [x, z, side] for every station, clockwise seen from above starting at the north end of the east stand. d > 27.5 = in front of the first row */
export function ring(d) {
  const key = d.toFixed(3); if (cache.has(key)) return cache.get(key);
  const x = HX - d, z = HZ - d, out = [], r = Math.max(0, F - d), c = 105 + r * RT2;                                                          // c: chamfer line x + z = c of bowl and roof opening
  const chE = [Math.min(c - z, x), z], chN = [x, Math.min(c - x, z)], k = THREE.MathUtils.smoothstep(18 - d, 0, 17.6);                          // k: 0 = chamfer (bowl), 1 = re-entrant outer line
  const outer = t => { const p = catmull(EC, t), a = catmull(EC, Math.max(0, t - 0.01)), b = catmull(EC, Math.min(1, t + 0.01)); let nx = -(b[1] - a[1]), nz = b[0] - a[0]; const l = Math.hypot(nx, nz); nx /= l; nz /= l; if (nx + nz < 0) { nx = -nx; nz = -nz; }
    const w = Math.sin(Math.PI * t); const ex = lerp(t < 0.5 ? 0 : 1, nx, w), ez = lerp(t < 0.5 ? 1 : 0, nz, w), m = Math.hypot(ex, ez) || 1; return [p[0] - d * ex / m, p[1] - d * ez / m]; };
  const east = t => { const a = [lerp(chE[0], chN[0], t), lerp(chE[1], chN[1], t)], b = outer(t); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]; }, e0 = east(0), e1 = east(1);
  seg([e0[0], z], [-e0[0], z], N.long, out, 'E');
  for (let i = 0; i < N.east; i++) { const p = east(i / N.east); out.push([-p[0], p[1], 'SE']); }
  const wx = Math.min(x, FX), wz = Math.min(z, FZ); seg([-x, e1[1]], [-x, -wz], N.short, out, 'S');
  for (let i = 0; i < N.west; i++) { const a = i / N.west * Math.PI / 2; out.push([-wx - r * Math.cos(a), -wz - r * Math.sin(a), 'SW']); }
  seg([-wx, -z], [wx, -z], N.long, out, 'W');
  for (let i = 0; i < N.west; i++) { const a = i / N.west * Math.PI / 2; out.push([wx + r * Math.sin(a), -wz - r * Math.cos(a), 'NW']); }
  seg([x, -wz], [x, e1[1]], N.short, out, 'N');
  for (let i = 0; i < N.east; i++) { const p = east(1 - i / N.east); out.push([p[0], p[1], 'NE']); }
  cache.set(key, out); return out;
}
export const STATIONS = 2 * N.long + 2 * N.short + 2 * N.west + 2 * N.east;

/* ── mesh builders ── */
export class Mesh3 { constructor() { this.p = []; this.uv = []; this.i = []; }
  quad(a, b, c, d, ua, ub, uc, ud) { const n = this.p.length / 3; this.p.push(...a, ...b, ...c, ...d); this.uv.push(...(ua ?? [0, 0]), ...(ub ?? [1, 0]), ...(uc ?? [1, 1]), ...(ud ?? [0, 1])); this.i.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  box(cx, cy, cz, sx, sy, sz, yaw = 0) { const c = Math.cos(yaw), s = Math.sin(yaw), P = (x, y, z) => [cx + x * c + z * s, cy + y, cz - x * s + z * c], x = sx / 2, y = sy / 2, z = sz / 2, U = (a, b) => [[0, 0], [a, 0], [a, b], [0, b]];
    this.quad(P(-x, -y, z), P(x, -y, z), P(x, y, z), P(-x, y, z), ...U(sx, sy)); this.quad(P(x, -y, -z), P(-x, -y, -z), P(-x, y, -z), P(x, y, -z), ...U(sx, sy)); this.quad(P(x, -y, z), P(x, -y, -z), P(x, y, -z), P(x, y, z), ...U(sz, sy)); this.quad(P(-x, -y, -z), P(-x, -y, z), P(-x, y, z), P(-x, y, -z), ...U(sz, sy));
    this.quad(P(-x, y, z), P(x, y, z), P(x, y, -z), P(-x, y, -z), ...U(sx, sz)); this.quad(P(-x, -y, -z), P(x, -y, -z), P(x, -y, z), P(-x, -y, z), ...U(sx, sz)); }
  geo(smooth = false) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setIndex(this.i); g.computeVertexNormals(); return g; } }
/** strip between ring lines a and b ({d, y}); keep(side, station, x, z) can leave holes. up: the visible side faces up / towards the pitch */
export function strip(M, a, b, { keep, flip = false } = {}) { const A = ring(a.d), B = ring(b.d), n = A.length; let s = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = Math.hypot(A[j][0] - A[i][0], A[j][1] - A[i][1]) || Math.hypot(B[j][0] - B[i][0], B[j][1] - B[i][1]), mx = (B[i][0] + B[j][0]) / 2, mz = (B[i][1] + B[j][1]) / 2, w = Math.hypot(a.d - b.d, a.y - b.y);
    if (!keep || keep(A[i][2], i, mx, mz)) { const q = [[A[i][0], a.y, A[i][1]], [A[j][0], a.y, A[j][1]], [B[j][0], b.y, B[j][1]], [B[i][0], b.y, B[i][1]]], u = [[s, 0], [s + l, 0], [s + l, w], [s, w]]; if (flip) M.quad(q[3], q[2], q[1], q[0], u[3], u[2], u[1], u[0]); else M.quad(...q, ...u); } s += l; } }
/** smooth swept surface through a list of [d, y] (roof, cladding): shared vertices, metre UVs (u around the ring, v along the profile) */
function sweep(profile, { flip = false } = {}) { const n = STATIONS + 1, p = [], uv = [], idx = []; let v = 0; const base = ring(0), arc = [0]; for (let i = 0; i < STATIONS; i++) { const j = (i + 1) % STATIONS; arc.push(arc[i] + Math.hypot(base[j][0] - base[i][0], base[j][1] - base[i][1])); }
  profile.forEach(([d, y], r) => { if (r) v += Math.hypot(d - profile[r - 1][0], y - profile[r - 1][1]); const R = ring(d); for (let i = 0; i < n; i++) { const q = R[i % STATIONS]; p.push(q[0], y, q[1]); uv.push(arc[i], v); } });
  for (let r = 0; r + 1 < profile.length; r++) for (let i = 0; i + 1 < n; i++) { const a = r * n + i, b = a + 1, c = a + n, d = c + 1; if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const nn = g.attributes.normal; for (let r = 0; r < profile.length; r++) { const a = r * n, b = a + n - 1, x = nn.getX(a) + nn.getX(b), y = nn.getY(a) + nn.getY(b), z = nn.getZ(a) + nn.getZ(b), l = Math.hypot(x, y, z) || 1; nn.setXYZ(a, x / l, y / l, z / l); nn.setXYZ(b, x / l, y / l, z / l); }
  return g; }
/** round steel members, one mesh */
export class Tubes { constructor(sides = 6) { this.n = sides; this.p = []; this.q = []; this.i = []; }
  add(a, b, r) { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), L = D.length(); if (L < 0.05) return; D.divideScalar(L); const U = Math.abs(D.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), S = U.clone().cross(D).normalize(), T = D.clone().cross(S), o = this.p.length / 3;
    for (let k = 0; k <= 1; k++) for (let i = 0; i < this.n; i++) { const t = i / this.n * Math.PI * 2, x = Math.cos(t), y = Math.sin(t), nx = S.x * x + T.x * y, ny = S.y * x + T.y * y, nz = S.z * x + T.z * y; this.p.push(A.x + D.x * L * k + nx * r, A.y + D.y * L * k + ny * r, A.z + D.z * L * k + nz * r); this.q.push(nx, ny, nz); }
    for (let i = 0; i < this.n; i++) { const j = (i + 1) % this.n; this.i.push(o + i, o + j, o + this.n + i, o + j, o + this.n + j, o + this.n + i); } }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.q, 3)); g.setIndex(this.i); return g; } }

/* ── where the stands are open ── */
const near = (list, v, w) => list.some(c => Math.abs(v - c) < w), along = (side, x, z) => (side === 'E' || side === 'W' ? x : z);
const lowerVom = (side, x, z) => (side === 'E' || side === 'W' ? near(REAL.lowerVomX, x, 2.75) : side === 'N' || side === 'S' ? near(REAL.lowerVomZ, z, 2.75) : false);
const upperVom = (side, x, z) => (side === 'E' || side === 'W' ? near(REAL.stairsX, x, 3.1) : side === 'N' || side === 'S' ? near(REAL.stairsZ, z, 3.1) : false);
const hasUpper = (side, x, z) => side !== 'NE' && side !== 'SE' && !(side === 'E' && Math.abs(x) > 67.8) && !((side === 'N' || side === 'S') && z > 28);
const VIP = (side, x) => side === 'W' && Math.abs(x) < 19.5, LV = 5, UV = 6;                                                                   // rows interrupted by a lower / upper access opening; VIP block (D01)

export const OPENINGS = { LV, UV, lowerHalf: 2.75, upperHalf: 3.1, hasUpper, VIP, along, near, stations: N, lerp };

export function buildStadiumReal() {
  const root = new THREE.Group(); root.name = 'LAB_REAL'; const mats = {}, std = (name, o) => (mats[name] ??= Object.assign(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o }), { name }));
  const put = (name, geometry, material) => { const m = new THREE.Mesh(geometry, material); m.name = name; root.add(m); return m; };
  const concrete = std('V6_concrete', { color: 0xb4b3ae, roughness: 0.9 }), dark = std('LAB_recess', { color: 0x4b4e52, roughness: 0.95 }), white = std('V10I_wall_concrete', { color: 0xdedfdc, roughness: 0.8 }), steel = std('V10I_truss_steel', { color: 0x6d747b, roughness: 0.55, metalness: 0.55 });
  const skinM = std('V51_Roof_metal', { color: 0xc3c8cc, roughness: 0.42, metalness: 1 }), roofM = std('LAB_Roof_metal', { color: 0xc4c9ce, roughness: 0.55, metalness: 0.75 }), under = std('V10I_roof_underside', { color: 0x8d9296, roughness: 0.8 }), blue = std('V10I_apron_blue', { color: 0x1547b8, roughness: 0.95 }), glass = std('LAB_glass', { color: 0x24323c, roughness: 0.12, metalness: 0.2 }), rail = std('LAB_rail', { color: 0x9aa1a7, roughness: 0.5, metalness: 0.7 });
  const L = REAL.lower, U = REAL.upper;

  /* bowl floor */
  { const M = new Mesh3(), A = ring(29.3), n = A.length, gx = 54.8, gz = 36.6; for (let i = 0; i < n; i++) { const a = A[i], b = A[(i + 1) % n], q = p => { const k = Math.min(gx / Math.max(1e-6, Math.abs(p[0])), gz / Math.max(1e-6, Math.abs(p[1]))); return [p[0] * k, 0.02, p[1] * k]; }; M.quad([a[0], 0.02, a[1]], [b[0], 0.02, b[1]], q(b), q(a)); } put('LAB_apron', M.geo(), blue); }
  /* front wall and rail */
  { const M = new Mesh3(); strip(M, { d: 29.3, y: 0 }, { d: 29.3, y: 1.3 }, { keep: (s, i, x, z) => !(VIP(s, x) && Math.abs(x) < 2.6) }); strip(M, { d: 29.3, y: 1.3 }, { d: 29.1, y: 1.3 }); strip(M, { d: 29.1, y: 1.3 }, { d: 29.1, y: 1.1 }); strip(M, { d: 29.1, y: 1.1 }, { d: F, y: 1.1 }); put('V10I_front_wall', M.geo(), white);
    const T = new Tubes(4), R = ring(29.2); for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length]; T.add([a[0], 2.1, a[1]], [b[0], 2.1, b[1]], 0.025); T.add([a[0], 1.3, a[1]], [a[0], 2.1, a[1]], 0.02); } put('LAB_front_rail', T.geo(), rail); }
  /* lower tier */
  { const M = new Mesh3(); for (let r = 0; r < L.rows; r++) { const d = F - L.depth * r, y = L.y0 + L.rise * r, keep = (s, i, x, z) => !(r < LV && lowerVom(s, x, z)) && !(VIP(s, x) && r > 8); strip(M, { d, y: r ? y - L.rise : 1.1 }, { d, y }, { keep }); strip(M, { d, y }, { d: d - L.depth, y }, { keep }); } put('ARCH_lower_rake', M.geo(), concrete);
    const V = new Mesh3(), D = new Mesh3(), yT = L.y0 + L.rise * (LV - 1) + 1.05, dd = L.depth * LV; const portal = (cx, cz, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, v) => [cx + u * c + v * s, cz - u * s + v * c], b = (M2, u, y, v, sx, sy, sz) => { const [px, pz] = P(u, v); M2.box(px, y, pz, sx, sy, sz, yaw); };
      for (let r = 0; r < LV; r++) for (const u of [-2.8, 2.8]) { const h = L.y0 + L.rise * r + 0.35; b(V, u, h / 2, L.depth * (r + 0.5), 0.22, h, L.depth); } b(V, 0, yT - 0.35, dd - 0.1, 5.6, 0.75, 0.25); b(D, 0, (yT - 0.7) / 2, dd + 1.2, 5.4, yT - 0.7, 0.1); b(V, 0, 0.05, dd / 2 + 0.6, 5.4, 0.1, dd + 1.2); };
    for (const x of REAL.lowerVomX) { portal(x, FZ, 0); if (Math.abs(x) > 19) portal(x, -FZ, Math.PI); } for (const z of REAL.lowerVomZ) { portal(FX, z, Math.PI / 2); portal(-FX, z, -Math.PI / 2); } put('ARCH_lower_portals', V.geo(), white); put('LAB_lower_portal_dark', D.geo(), dark); }
  const dBack = F - L.depth * L.rows, yBack = L.y0 + L.rise * (L.rows - 1);
  { const M = new Mesh3(), keep = (s, i, x) => !VIP(s, x); strip(M, { d: dBack, y: yBack }, { d: 9.2, y: yBack }, { keep }); put('ARCH_mid_concourse', M.geo(), concrete); const G = new Mesh3(), b = ring(9.2); void b; strip(G, { d: 9.3, y: yBack }, { d: 9.3, y: 9.2 }); put('LAB_concourse_back', G.geo(), dark); }
  /* hospitality block in the middle of the west stand (D01, photos A02/A03): glazed volume behind the VIP seats, fascia above */
  { const y0 = 4.2, h = 2.25, z0 = -(HZ - (F - L.depth * 9)), G = new Mesh3(), W = new Mesh3(); G.box(0, y0 + h / 2, z0 - 1.2, 38, h, 0.1); W.box(0, y0 + h + 0.12, z0 - 2.0, 39, 0.35, 3.6); W.box(0, y0 - 0.1, z0 - 1.0, 39, 0.2, 2.4); for (let x = -19; x <= 19.1; x += 3.8) W.box(x, y0 + h / 2, z0 - 1.12, 0.16, h, 0.16); W.box(0, y0 + h + 0.12, z0 - 6.0, 39, 0.35, 4.6); for (const x of [-19.6, 19.6]) W.box(x, y0 + 1.1, z0 - 4.0, 0.25, 3.0, 8.4);   // between the drawing levels 4.20 and 6.45
    put('LAB_hospitality_glass', G.geo(), glass); put('LAB_hospitality_frame', W.geo(), white); }
  /* upper tier */
  { const M = new Mesh3(), W = new Mesh3(), D = new Mesh3(), up = (s, i, x, z) => hasUpper(s, x, z), y1 = U.y0 - 0.5;
    strip(W, { d: 12.0, y: y1 }, { d: 12.0, y: y1 + 0.8 }, { keep: up }); strip(W, { d: 12.0, y: y1 + 0.8 }, { d: 11.8, y: y1 + 0.8 }, { keep: up }); strip(W, { d: 11.8, y: y1 + 0.8 }, { d: 11.8, y: y1 + 0.3 }, { keep: up }); strip(M, { d: 11.8, y: y1 + 0.3 }, { d: U.front, y: y1 + 0.3 }, { keep: up }); strip(D, { d: 12.0, y: y1 }, { d: 9.2, y: y1 }, { keep: up, flip: true });
    for (let r = 0; r < U.rows; r++) { const d = U.front - U.depth * r, y = U.y0 + U.rise * r, keep = (s, i, x, z) => up(s, i, x, z) && !(r < UV && upperVom(s, x, z)); strip(M, { d, y: r ? y - U.rise : y1 + 0.3 }, { d, y }, { keep }); strip(M, { d, y }, { d: d - U.depth, y }, { keep }); }
    const db = U.front - U.depth * U.rows, yb = U.y0 + U.rise * (U.rows - 1); strip(W, { d: db, y: yb }, { d: db, y: 16.0 }, { keep: up }); strip(D, { d: db - 0.15, y: 16.0 }, { d: db - 0.15, y: 9.2 }, { keep: up });
    const portal = (cx, cz, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw), dd = U.depth * UV, yT = U.y0 + U.rise * (UV - 1) + 0.4, y0 = y1 + 0.3, h = yT - y0, b = (M2, u, y, v, sx, sy, sz) => M2.box(cx + u * c + v * s, y, cz - u * s + v * c, sx, sy, sz, yaw); for (let r = 0; r < UV; r++) for (const u of [-3.15, 3.15]) { const top = U.y0 + U.rise * r + 0.35; b(W, u, (y0 + top) / 2, U.depth * (r + 0.5), 0.18, top - y0, U.depth); } b(W, 0, yT + 0.25, dd - 0.05, 6.3, 0.5, 0.2); b(D, 0, y0 + h / 2, dd + 0.05, 6.1, h, 0.08); b(M, 0, y0 + 0.03, dd / 2, 6.1, 0.06, dd); };
    for (const x of REAL.stairsX) { portal(x, HZ - U.front, 0); portal(x, -(HZ - U.front), Math.PI); } for (const z of REAL.stairsZ) { portal(HX - U.front, z, Math.PI / 2); portal(-(HX - U.front), z, -Math.PI / 2); }
    { const T = new Tubes(4), R = ring(11.9); for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length]; if (!hasUpper(a[2], a[0], a[1])) continue; for (const h of [1.1, 1.4]) T.add([a[0], y1 + h, a[1]], [b[0], y1 + h, b[1]], 0.022); T.add([a[0], y1 + 0.8, a[1]], [a[0], y1 + 1.4, a[1]], 0.018); } put('LAB_upper_rail', T.geo(), rail); }   // the wall must stay under the line from the first-row eye to the near touchline; photo B16 shows a rail above it
    put('ARCH_upper_rake', M.geo(), concrete); put('STRUCT_upper_back_wall', W.geo(), white); put('STRUCT_upper_soffit', D.geo(), dark); }
  /* roof, cladding */
  put('ROOF_V10_membrane', sweep([[REAL.lip.d, REAL.lip.y - 0.35], [REAL.lip.d, REAL.lip.y], [18, 23.2], [9, 21.55], [1.6, 20.2], [REAL.eave.d, REAL.eave.y]]), roofM); put('FACADE_V10_skin', sweep(REAL.skin), skinM);
  put('V10I_roof_underside', sweep([[REAL.lip.d - 0.05, REAL.lip.y - 0.35], [18, 22.85], [9, 21.2], [0.4, 19.6], [-2.2, 18.7]], { flip: true }), under);
  { const n = ring(1.6), T = new Tubes(4); for (let i = 0; i < n.length; i++) { const a = n[i], b = n[(i + 1) % n.length]; T.add([a[0], 20.22, a[1]], [b[0], 20.22, b[1]], 0.13); } put('LAB_roof_gutter', T.geo(), dark); }
  /* expansion joints of the roof: x = 60, −4, −59 on the west side measured on photo 9; the same on the east side (deduced); one per end at the middle (deduced) */
  { const T = new Tubes(4), rib = f => { for (const [a, b] of [[[1.6, 20.24], [REAL.lip.d - 0.2, REAL.lip.y + 0.03]]]) T.add(f(a), f(b), 0.16); }; for (const x of [60, -4, -59]) for (const s of [1, -1]) rib(([d, y]) => [x, y, s * (HZ - d)]); for (const s of [1, -1]) rib(([d, y]) => [s * (HX - d), y, -6]); put('LAB_roof_joints', T.geo(), dark); }

  /* steel: roof trusses, columns, bracing */
  const S = new Tubes(6), C = new Tubes(6), colTop = 16.1, levels = [3.1, 6.45, 9.7, 12.9, 16.1], W2 = 1.45;
  /** frame at ring position: O(d, w) = plan point at depth d and lateral offset w */
  const frame = (O, { reach = 1, columns = true, drop = 0 } = {}) => { const at = ([d, y], w) => { const [x, z] = O(d * reach + (1 - reach) * 0.65, w); return [x, y, z]; }, T = REAL.top.map(([d, y]) => [d, y - drop]), B = REAL.bottom.map(([d, y]) => [d, y - drop]);
    for (const w of [-W2, W2]) { for (let i = 0; i + 1 < T.length; i++) S.add(at(T[i], w), at(T[i + 1], w), 0.13); S.add(at(T[0], w), at(B[0], w), 0.1); for (let i = 0; i + 1 < B.length; i++) S.add(at(B[i], w), at(B[i + 1], w), 0.13); for (let i = 0; i < B.length; i++) { S.add(at(B[i], w), at(T[i + 1], w), 0.075); if (i + 1 < B.length) S.add(at(T[i + 1], w), at(B[i + 1], w), 0.075); } S.add(at([-1.03, 16.1], w), at(T[5], w), 0.1); }
    for (let i = 0; i < T.length; i++) { S.add(at(T[i], -W2), at(T[i], W2), 0.06); if (i + 1 < T.length) S.add(at(T[i], i % 2 ? W2 : -W2), at(T[i + 1], i % 2 ? -W2 : W2), 0.05); } for (let i = 0; i < B.length; i++) { S.add(at(B[i], -W2), at(B[i], W2), 0.06); if (i + 1 < B.length) S.add(at(B[i], i % 2 ? W2 : -W2), at(B[i + 1], i % 2 ? -W2 : W2), 0.05); }
    if (!columns) return; const cd = [3.05, -1.03]; for (const w of [-W2, W2]) { for (const d of cd) C.add(at([d, 0], w), at([d, colTop], w), 0.2); let y0 = 0.1; levels.forEach((y, k) => { C.add(at([cd[0], y], w), at([cd[1], y], w), 0.1); C.add(at([cd[k % 2], y0], w), at([cd[1 - k % 2], y], w), 0.09); y0 = y; }); C.add(at([-1.03, 16.1], w), at([(drop ? 0.7 : 0) - 4.2, 15.9], w), 0.08); C.add(at([-1.03, 12.9], w), at([(drop ? 0.7 : 0) - 3.9, 12.7], w), 0.08); C.add(at([-1.03, 9.7], w), at([(drop ? 0.7 : 0) - 3.0, 9.6], w), 0.08); C.add(at([-1.03, 6.45], w), at([-1.8, 6.4], w), 0.08); }
    for (const d of cd) { let y0 = 0.1; levels.forEach((y, k) => { C.add(at([d, y], -W2), at([d, y], W2), 0.09); C.add(at([d, y0], k % 2 ? W2 : -W2), at([d, y], k % 2 ? -W2 : W2), 0.08); y0 = y; }); }
    for (const w of [-W2, W2]) for (const d of cd) { const [x, z] = O(d, w); foot.box(x, 0.12, z, 0.8, 0.24, 0.8); } };
  const foot = new Mesh3(), lineE = s => (d, w) => [s + w, HZ - d], lineW = s => (d, w) => [s + w, -(HZ - d)], lineN = s => (d, w) => [HX - d, s + w], lineS = s => (d, w) => [-(HX - d), s + w];
  for (const x of REAL.trussX) { frame(lineE(x), { drop: Math.abs(x) > 62 ? 0.7 : 0 }); frame(lineW(x)); } for (const z of REAL.trussZ) { const o = { drop: z > 30 ? 0.7 : 0 }; frame(lineN(z), o); frame(lineS(z), o); }
  for (const sx of [1, -1]) for (const a of [12, 34, 56, 78]) { const t = THREE.MathUtils.degToRad(a), c = Math.cos(t), s = Math.sin(t); frame((d, w0) => { const r = F - d, w = w0 * Math.min(1, r / 9); return [sx * (FX + r * c - w * s), -FZ - r * s - w * c]; }, { reach: 0.94, drop: 0.5 }); }      // west corner fans (D05: 4 each)
  for (const sx of [1, -1]) for (const t of [0.04, 0.2, 0.36, 0.5, 0.64, 0.8, 0.96]) { const k = Math.round(t * N.east), i0 = STATIONS - 1 - Math.round(t * (N.east - 1)), P = d => { const q = ring(Math.max(-4.4, d))[i0]; return [sx * q[0], q[1]]; }, a = P(0), b = P(4), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, px = -(b[1] - a[1]) / l, pz = (b[0] - a[0]) / l; void k; frame((d, w) => { const q = P(d); return [q[0] + px * w * 0.55, q[1] + pz * w * 0.55]; }, { drop: 0.7 });   // drop: the roof folds between two stations at the corners, the steel stays under it
  }   // east corner lattices
  /* longitudinal trusses under the roof and braces between the columns, in the straight runs */
  { const run = (list, line) => { for (let k = 0; k + 1 < list.length; k++) { const a = line(list[k]), b = line(list[k + 1]), sg = Math.sign(list[k + 1] - list[k]), gap = Math.abs(list[k + 1] - list[k]) - 2 * W2; if (gap < 1) continue; const g = (f, d, y) => { const p = a(d, sg * W2), q = b(d, -sg * W2); return [lerp(p[0], q[0], f), y, lerp(p[1], q[1], f)]; };
        for (const [d, yt, yb] of [[21.5, 23.5, 21.9], [3.5, 20.3, 16.5]]) { const m = 4; S.add(g(0, d, yt), g(1, d, yt), 0.09); S.add(g(0, d, yb), g(1, d, yb), 0.09); for (let i = 0; i < m; i++) { S.add(g(i / m, d, i % 2 ? yt : yb), g((i + 1) / m, d, i % 2 ? yb : yt), 0.06); } } for (const d of [16.7, 11.35]) S.add(g(0, d, d > 12 ? 22.6 : 21.65), g(1, d, d > 12 ? 22.6 : 21.65), 0.07);
        for (const y of [6.45, 16.1]) C.add(g(0, -1.03, y), g(1, -1.03, y), 0.1); if (gap > 6) { C.add(g(0, -1.03, 0.2), g(0.5, -1.03, 6.4), 0.09); C.add(g(1, -1.03, 0.2), g(0.5, -1.03, 6.4), 0.09); } } };
    run(REAL.trussX, lineE); run(REAL.trussX, lineW); run(REAL.trussZ, lineN); run(REAL.trussZ, lineS); }
  put('V10I_truss_main', S.geo(), steel); const colM = std('V10_steel_grey', { color: 0x59626c, roughness: 0.6, metalness: 0.5 }); put('STRUCT_V10_columns', C.geo(), colM); put('LAB_footings', foot.geo(), concrete);

  /* back of the lower stand, stairs to the upper accesses (6 west and 6 east measured, 3 per end from D01) */
  { const D = new Mesh3(), W = new Mesh3(); strip(D, { d: 12.8, y: 0 }, { d: 12.8, y: yBack }, { flip: true }); strip(D, { d: 12.8, y: yBack - 0.35 }, { d: 9.2, y: yBack - 0.35 }, { flip: true });
    const stair = (cx, cz, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw), b = (M2, u, y, v, sx, sy, sz) => M2.box(cx + u * c + v * s, y, cz - u * s + v * c, sx, sy, sz, yaw), n = 20, h = 3.4; for (let i = 0; i < n; i++) { const y = h * (i + 1) / n; b(W, 0, y - 0.17, 4.6 - i * 0.3, 2.3, 0.34, 0.32); } b(W, -1.22, h / 2 + 0.55, 1.7, 0.12, 1.0, 0.12); b(W, 0, h - 0.12, -2.6, 5.2, 0.25, 3.4); b(W, 0, h + 1.35, -1.0, 5.2, 0.6, 0.2); b(D, 0, h + 0.5, -4.2, 5.0, 2.6, 0.1); for (const u of [-2.4, 2.4]) b(W, u, h / 2, -1.2, 0.3, h, 0.3);
      for (const u of [-1.1, 1.1]) for (let i = 0; i < n; i += 4) b(W, u, h * (i + 1) / n + 0.5, 4.6 - i * 0.3, 0.05, 1.0, 0.05); };
    for (const x of REAL.stairsX) { stair(x, -HZ, Math.PI); stair(x, HZ, 0); } for (const z of REAL.stairsZ) { stair(HX, z, Math.PI / 2); stair(-HX, z, -Math.PI / 2); }
    put('STRUCT_rear_wall', D.geo(), dark); put('LAB_stairs', W.geo(), concrete); }

  /* permanent screens in the east corners; 16 × 8 m is the more likely announced size (docs/nx3/REFERENCE_ONLINE.md) */
  { const face = new Mesh3(), box = new Mesh3(); for (const sx of [1, -1]) { const cx = sx * 72.5, cz = 47.4, yaw = Math.atan2(-cx, -cz), n = [Math.sin(yaw), Math.cos(yaw)], r = [Math.cos(yaw), -Math.sin(yaw)]; box.box(cx, 14.2, cz, 16.6, 8.6, 0.9, yaw); const P = (u, v) => [cx + r[0] * u + n[0] * 0.5, 14.2 + v, cz + r[1] * u + n[1] * 0.5]; face.quad(P(-8, -4), P(8, -4), P(8, 4), P(-8, 4)); }
    put('V10SB_cabinet', box.geo(), dark); put('V10SB_display', face.geo(), std('V10SB_display_mat', { color: 0x05080f, roughness: 0.35, emissive: 0x1b3f8f, emissiveIntensity: 0.6 })); }
  /* projectors on the roof edge: dense groups east and west, few on the ends (photos A10, B16) */
  { const B = new Mesh3(), E = new Mesh3(), spots = []; const add = (x, z) => { const yaw = Math.atan2(-x * 0.55, -z), n = [Math.sin(yaw), Math.cos(yaw)]; B.box(x, 25.25, z, 0.75, 0.65, 0.3, yaw); E.box(x + n[0] * 0.19, 25.2, z + n[1] * 0.19, 0.62, 0.5, 0.06, yaw); spots.push([x, z]); };
    const zl = HZ - 26.2, xl = HX - 26.2; for (const s of [1, -1]) { for (const g of [-46, -34, -22, 22, 34, 46]) for (let k = -3; k <= 3; k++) add(g + k * 1.35, s * zl); for (const g of [-30, -10, 10, 28]) for (const k of [-0.7, 0.7]) add(s * xl, g + k); }
    put('V10I_lip_projectors', B.geo(), dark); put('V10I_lip_lenses', E.geo(), std('V10I_projector_lens', { color: 0xdfe6ee, roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 1 })); root.userData.lamps = spots; }
  /* paved ring around the building */
  { const M = new Mesh3(); strip(M, { d: 13, y: 0.03 }, { d: -13, y: 0.03 }); put('FOUND_podium_slab', M.geo(), std('LAB_paving', { color: 0xb9b6ad, roughness: 0.92 })); }
  root.traverse(o => { if (o.isMesh) { o.matrixAutoUpdate = false; o.updateMatrix(); } });
  return { root, materials: Object.values(mats) };
}
