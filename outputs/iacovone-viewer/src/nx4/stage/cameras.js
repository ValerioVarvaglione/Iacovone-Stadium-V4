// NX-4 · Cameras. Pure functions (no page, no renderer): where the camera stands for the whole stadium, a stand, a block, a seat; how it flies; the opening movement. Tested in test/nx4/cameras.test.js against the real shape of roof and stands.
import * as THREE from 'three';
import { fit } from '../../lab/e/framing.js';
import { REAL } from '../../lab/stadium-real.js';
import { eyeOf, aimOf, SEAT_FOV } from '../core/eye.js';
const V = a => new THREE.Vector3(...a), UP = new THREE.Vector3(0, 1, 0), mix = (a, b, k) => a + (b - a) * k, m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), t = new THREE.Vector3();
export const isPortrait = a => a.w / a.h < 0.9;
/** approved cameras E1 (desktop) and M1 (phone, 7 % farther) of NX-3.4 */
export const OVERVIEW = { land: { pos: [-120, 83, -174], look: [-6, 3, -6], fill: 0.86, up: -0.10 }, port: { pos: [-353, 136.5, -102.7], look: [0, 6, 0], fill: 0.97, up: -0.02 } };
export function overview(a) { const S = isPortrait(a) ? OVERVIEW.port : OVERVIEW.land, pos = V(S.pos), look = V(S.look); return { kind: 'overview', pos, look, lens: fit({ pos, look, fill: S.fill, up: S.up }, a) }; }

/** lens that shows all `pts` inside the free part of the screen */
export function fitPoints(pts, pos, look, a, fill = 0.94, max = 100) {
  m4.lookAt(pos, look, UP); qt.setFromRotationMatrix(m4).invert(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of pts) { t.copy(p).sub(pos).applyQuaternion(qt); const z = Math.max(1, -t.z), x = t.x / z, y = t.y / z; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const right = a.right ?? 0, bottom = a.bottom ?? 0, top = a.top ?? 0, left = a.left ?? 0, fw = a.w - right - left, fh = a.h - bottom - top, k = Math.min(fill * fw / (x1 - x0), fill * fh / (y1 - y0)), fov = THREE.MathUtils.clamp(2 * Math.atan(a.h / 2 / k) * 57.29578, 12, max), K = a.h / 2 / Math.tan(fov / 114.59156);
  return { fov, sx: (left - right) / 2 - K * (x0 + x1) / 2, sy: (bottom - top) / 2 - K * (y0 + y1) / 2 };
}
const FACE = [[0, 1], [0, -1], [-1, 0], [1, 0]];                                         // west, east, north, south → towards the pitch
const boxOf = (m, list) => { const b = new THREE.Box3(); for (const i of list) b.expandByPoint(t.set(m.x[i], m.y[i] + 0.5, m.z[i])); return b; };
/** corner points of a group of seats: enough for the lens */
const outline = (m, list) => { const step = Math.max(1, Math.floor(list.length / 160)), out = []; for (let k = 0; k < list.length; k += step) out.push(new THREE.Vector3(m.x[list[k]], m.y[list[k]] + 0.5, m.z[list[k]])); out.push(new THREE.Vector3(m.x[list.at(-1)], m.y[list.at(-1)] + 0.5, m.z[list.at(-1)])); return out; };
export function standPose(m, sector, tier, a) {
  const list = m.blocks.filter(b => b.sector === sector && (tier == null || b.tier === tier)).flatMap(b => b.seats), c = boxOf(m, list).getCenter(new THREE.Vector3()), [nx, nz] = FACE[sector], pos = nz ? new THREE.Vector3(c.x * 0.4, tier === 0 ? 17 : 19.5, nz * 38) : new THREE.Vector3(nx * 58, tier === 0 ? 17 : 19.5, c.z * 0.4), look = c.clone(); return { kind: 'stand', pos, look, lens: fitPoints(outline(m, list), pos, look, a, isPortrait(a) ? 1.12 : 0.95, 118) };
}
export function blockPose(m, id, a) {
  const b = m.blocks[id], c = new THREE.Vector3(b.x, b.y + 0.4, b.z); let nx = 0, nz = 0; for (const i of b.seats) { nx += Math.sin(m.yaw[i]); nz += Math.cos(m.yaw[i]); } const l = Math.hypot(nx, nz) || 1, D = isPortrait(a) ? 34 : 29, y = b.tier ? b.y + 5.2 : b.y + 10.5, pos = new THREE.Vector3(b.x + nx / l * -D * sign(b, nx, nz), y, b.z + nz / l * -D * sign(b, nx, nz)); return { kind: 'block', pos, look: c, lens: fitPoints(outline(m, b.seats), pos, c, a, 0.93, 90), box: boxOf(m, b.seats) };
}
/** yaw of a seat turns its back or its front to +z depending on the model: what matters is that the camera stands on the pitch side */
const sign = (b, nx, nz) => (b.x * nx + b.z * nz > 0 ? 1 : -1);
export function seatPose(m, i, a) { const pos = V(eyeOf(m, i)), look = V(aimOf(m, i)), p = isPortrait(a), h = a.h, bottom = a.bottom ?? 0, right = a.right ?? 0, left = a.left ?? 0; return { kind: 'seat', pos, look, lens: { fov: p ? SEAT_FOV.port : SEAT_FOV.land, sx: (left - right) / 2, sy: (bottom - (a.top ?? 0)) / 2 * (p ? 0.8 : 1) }, h }; }

/** ── solids the camera must not cross: roof ring and stands, as height ranges at a point of the plan ── */
const HX = REAL.halfX, HZ = REAL.halfZ, LIP = REAL.lip.d;
export const depthAt = (x, z) => Math.min(HX - Math.abs(x), HZ - Math.abs(z), (HX + HZ - 4 - Math.abs(x) - Math.abs(z)) * 0.7071);   // metres from the outer line towards the pitch; corners are cut
export function solidAt(x, z) { const d = depthAt(x, z); if (d < -4.6) return null; if (d < 0) return [[6, 20.6]]; const roof = d < LIP ? [20 + (24.9 - 20) * Math.min(1, d / LIP) - 1.0, 20.4 + (25.4 - 20) * Math.min(1, d / LIP)] : null, L = REAL.lower, U = REAL.upper; let floor = 0; if (d < L.front) floor = L.y0 + L.rise * Math.min(L.rows - 1, Math.max(0, (L.front - d) / L.depth)); const deck = d < U.front + 1.6 ? [8.6, U.y0 + U.rise * Math.min(U.rows - 1, Math.max(0, (U.front - d) / U.depth))] : null; return [roof, [-5, floor], deck].filter(Boolean); }
export const blocked = (p, pad = 0.4) => { const s = solidAt(p.x, p.z); if (!s) return p.y < 1.4; return s.some(([a, b]) => p.y > a - pad && p.y < b + pad) || p.y < 0.6; };
const inBowl = p => { const d = depthAt(p.x, p.z); return d > 0 && p.y < 26; };

/** path between two poses: straight when free, over the roof when one end is outside and the other inside the bowl */
export function flight(from, to) {
  const a = from.pos, b = to.pos, I = inBowl(a), J = inBowl(b); let P;
  if (I === J && I) { const low = Math.min(a.y, b.y), mid = a.clone().lerp(b, 0.5).multiplyScalar(0.72); mid.y = Math.max(low + 3, Math.min(19, (a.y + b.y) / 2 + 1)); P = [a, mid.clone().lerp(a, 0.35), mid.clone().lerp(b, 0.35), b]; }
  else if (I === J) { const mid = a.clone().add(b).multiplyScalar(0.5); mid.y = Math.max(mid.y, 60); P = [a, a.clone().lerp(mid, 0.6), b.clone().lerp(mid, 0.6), b]; }
  else { const inn = I ? a : b, out = I ? b : a, over = new THREE.Vector3(inn.x * 0.42, 62, inn.z * 0.30), down = new THREE.Vector3(inn.x * 0.62, Math.max(inn.y + 9, 22), inn.z * 0.42), up = out.clone().lerp(over, 0.5); up.y = Math.max(out.y, 74); P = I ? [a, down, over, up, b] : [a, up, over, down, b]; }
  const n = P.length - 1, C = n === 3 ? [1, 3, 3, 1] : [1, 4, 6, 4, 1];
  return k => P.reduce((o, p, i) => o.addScaledVector(p, C[i] * (1 - k) ** (n - i) * k ** i), new THREE.Vector3());
}
export const ease = k => k * k * k * (k * (k * 6 - 15) + 10);
/** pose at time k of a flight. The look point travels too, so the pitch stays in the picture */
export function flyPose(from, to, path, k) { const e = ease(k); return { pos: path(e), look: from.look.clone().lerp(to.look, ease(Math.min(1, k * 1.08))), lens: { fov: mix(from.lens.fov, to.lens.fov, e), sx: mix(from.lens.sx, to.lens.sx, e), sy: mix(from.lens.sy, to.lens.sy, e) } }; }

/** ── opening: façade and sign of the east stand seen from Campo B → up and around the south end → over the roof the pitch, then TARANTO → exactly the overview ──
   The sign decides where the film starts, not the other way round. The camera turns around the stadium on one side only and never crosses roof or buildings (test/nx4/cameras.test.js) */
export const INTRO = { land: { seconds: 5, pos: [-62, 24, 196], look: [-3, 11.5, 75], fill: 0.80 }, port: { seconds: 4.8, pos: [-96, 27, 214], look: [-2, 12, 75], fill: 0.95 } };
/** speed: ramp up during r, constant, ramp down during r */
export const glide = (t, r) => { const v = 1 / (1 - r); return t < r ? v * t * t / (2 * r) : t <= 1 - r ? v * (t - r / 2) : 1 - v * (1 - t) * (1 - t) / (2 * r); };
const smooth = k => k * k * (3 - 2 * k), turnOf = v => { const a = Math.atan2(v.z, v.x); return a < 0 ? a + 2 * Math.PI : a; };
export function introPose(k, a) {
  const E = overview(a), S = INTRO[isPortrait(a) ? 'port' : 'land'], p0 = V(S.pos), l0 = V(S.look), ends = [[41, 9.5, 75], [-41, 9.5, 75], [41, 16.5, 75], [-41, 16.5, 75]].map(V), L0 = fitPoints(ends, p0, l0, a, S.fill, 64), u = Math.min(1, Math.max(0, k));
  /* hold on the sign, then one even turn: speed grows and falls gently, no peak above 35° per second */
  const t = Math.max(0, (u - 0.07) / 0.93), s = glide(t, 0.2), q = Math.min(1, Math.max(0, s));
  const a0 = turnOf(p0), a1 = turnOf(E.pos), r0 = Math.hypot(p0.x, p0.z), r1 = Math.hypot(E.pos.x, E.pos.z), an = mix(a0, a1, q), r = mix(r0, r1, smooth(q)), y = mix(p0.y, E.pos.y, 1 - (1 - q) ** 1.7), w = smooth(Math.min(1, q * 1.25));
  if (u >= 1) return { pos: E.pos, look: E.look, lens: E.lens }; return { pos: new THREE.Vector3(Math.cos(an) * r, y, Math.sin(an) * r), look: l0.clone().lerp(E.look, w), lens: { fov: mix(L0.fov, E.lens.fov, w), sx: mix(L0.sx, E.lens.sx, w), sy: mix(L0.sy, E.lens.sy, w) } };
}
