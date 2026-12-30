// NX-4 · Cameras. Pure functions (no page, no renderer): where the camera stands for the whole stadium, a stand, a block, a seat; how it flies; the opening movement. Tested in test/nx4/cameras.test.js against the real shape of roof and stands.
import * as THREE from 'three';
import { fit } from '../../lab/e/framing.js';
import { blocked, depthAt, solidAt } from './solids.js'; export { blocked, depthAt, solidAt };
import { STAND, BLOCK } from './stand-cameras.js'; import { FACE, corners, judge, standAt, tangents, thickness, scaleOf } from './framing.js';
import { eyeOf, aimOf, SEAT_FOV } from '../core/eye.js';
const V = a => new THREE.Vector3(...a), UP = new THREE.Vector3(0, 1, 0), mix = (a, b, k) => a + (b - a) * k, m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), t = new THREE.Vector3();
export const isPortrait = a => a.w / a.h < 0.9;
/** approved cameras E1 (desktop) and M1 (phone, 7 % farther) of NX-3.4 */
export const OVERVIEW = { land: { pos: [-120, 83, -174], look: [-6, 3, -6], fill: 0.86, up: -0.10 }, port: { pos: [-353, 136.5, -102.7], look: [0, 6, 0], fill: 0.97, up: -0.02 } };
export function overview(a) { const S = isPortrait(a) ? OVERVIEW.port : OVERVIEW.land, pos = V(S.pos), look = V(S.look); return { kind: 'overview', pos, look, lens: fit({ pos, look, fill: S.fill, up: S.up }, a) }; }

/** lens that shows all `pts` inside the free part of the screen */
export function fitPoints(pts, pos, look, a, fill = 0.94, max = 100, up = UP) {
  m4.lookAt(pos, look, up); qt.setFromRotationMatrix(m4).invert(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of pts) { t.copy(p).sub(pos).applyQuaternion(qt); const z = Math.max(1, -t.z), x = t.x / z, y = t.y / z; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const right = a.right ?? 0, bottom = a.bottom ?? 0, top = a.top ?? 0, left = a.left ?? 0, fw = a.w - right - left, fh = a.h - bottom - top, k = Math.min(fill * fw / (x1 - x0), fill * fh / (y1 - y0)), fov = THREE.MathUtils.clamp(2 * Math.atan(a.h / 2 / k) * 57.29578, 12, max), K = a.h / 2 / Math.tan(fov / 114.59156);
  return { fov, sx: (left - right) / 2 - K * (x0 + x1) / 2, sy: (bottom - top) / 2 - K * (y0 + y1) / 2 };
}
const boxOf = (m, list) => { const b = new THREE.Box3(); for (const i of list) b.expandByPoint(t.set(m.x[i], m.y[i] + 0.5, m.z[i])); return b; };
/** corner points of a group of seats: enough for the lens */
const outline = (m, list) => { const step = Math.max(1, Math.floor(list.length / 160)), out = []; for (let k = 0; k < list.length; k += step) out.push(new THREE.Vector3(m.x[list[k]], m.y[list[k]] + 0.5, m.z[list[k]])); out.push(new THREE.Vector3(m.x[list.at(-1)], m.y[list.at(-1)] + 0.5, m.z[list.at(-1)])); return out; };
const memo = new WeakMap(), of = (m, k, f) => { let c = memo.get(m); if (!c) memo.set(m, c = new Map()); if (!c.has(k)) c.set(k, f()); return c.get(k); };
/** a stand or one ring of it. Beside a panel: raised. On an upright or low screen: the candidate of the chosen style («a» close, «b» raised, «c» oblique) that makes the blocks thickest in the area that is really free */
/** lens for another free area from where the camera already is: the panel opens and closes, the camera does not move */
export function lensOf(m, p, a) {
  if (p.near) return centred(p.lens.fov, a); if (p.kind === 'stand') return fitPoints(standSet(m, p.sector, p.tier).rim, p.pos, p.look, a, 0.96, 150, p.up); if (p.kind === 'block') return fitPoints(blockSet(m, p.id).rim, p.pos, p.look, a, 0.94, 100); return p.kind === 'seat' ? seatPose(m, p.i, a).lens : overview(a).lens;
}
export const centred = (fov, a) => ({ fov, sx: ((a.left ?? 0) - (a.right ?? 0)) / 2, sy: ((a.bottom ?? 0) - (a.top ?? 0)) / 2 });
const standSet = (m, sector, tier) => of(m, `s${sector}${tier}`, () => { const B = m.blocks.filter(b => b.sector === sector && (tier == null || b.tier === tier)), list = B.flatMap(b => b.seats); return { c: boxOf(m, list).getCenter(new THREE.Vector3()), K: corners(m, B), rim: outline(m, list) }; });
const blockSet = (m, id) => of(m, `b${id}`, () => { const b = m.blocks[id]; let nx = 0, nz = 0; for (const i of b.seats) { nx += Math.sin(m.yaw[i]); nz += Math.cos(m.yaw[i]); } const l = Math.hypot(nx, nz) || 1, s = -sign(b, nx, nz) / l; return { n: [nx * s, nz * s], rim: outline(m, b.seats), box: boxOf(m, b.seats) }; });
export function standPose(m, sector, tier, a, style = 'c') {
  const S = standSet(m, sector, tier), c = S.c;
  if (!isPortrait(a) && a.h > 520) style = 'b';
  let best = null, top = -Infinity; /* while a phone turns the free area can be negative for a moment: still a camera */ for (const g of STAND[`${style}${sector}${tier ?? 'n'}`]) { const q = standAt(c, sector, g), T = S.K.map(P => tangents(P, q.pos, q.look, q.up)), k = scaleOf(T.flat(), a), r = judge(T.map(P => thickness(P) * k)); if (r > top) { top = r; best = q; } }
  return { kind: 'stand', ...best, lens: fitPoints(S.rim, best.pos, best.look, a, 0.96, 150, best.up), px: top };
}
export function blockPose(m, id, a) {
  const b = m.blocks[id], c = new THREE.Vector3(b.x, b.y + 0.4, b.z), S = blockSet(m, id); let best = null, top = -Infinity; /* while a phone turns the free area can be negative for a moment: still a camera */
  /* the higher the camera, the more the rows open: taken as far as the free height allows, never more than the width needs */
  for (const [D, y] of BLOCK[id]) { const pos = new THREE.Vector3(b.x + S.n[0] * D, b.y + y, b.z + S.n[1] * D), T = tangents(S.rim, pos, c), k = scaleOf(T, a, 0.94), d = Math.hypot(D, y), r = k / d * Math.min(1, 0.4 + y / d); if (r > top) { top = r; best = pos; } }
  return { kind: 'block', pos: best, look: c, lens: fitPoints(S.rim, best, c, a, 0.94, 100), box: S.box };
}
/** yaw of a seat turns its back or its front to +z depending on the model: what matters is that the camera stands on the pitch side */
const sign = (b, nx, nz) => (b.x * nx + b.z * nz > 0 ? 1 : -1);
export function seatPose(m, i, a) { const pos = V(eyeOf(m, i)), look = V(aimOf(m, i)), p = isPortrait(a), h = a.h, bottom = a.bottom ?? 0, right = a.right ?? 0, left = a.left ?? 0; return { kind: 'seat', pos, look, lens: { fov: p ? SEAT_FOV.port : SEAT_FOV.land, sx: (left - right) / 2, sy: (bottom - (a.top ?? 0)) / 2 * (p ? 0.8 : 1) }, h }; }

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
export function flyPose(from, to, path, k) { const e = ease(k); return { pos: path(e), look: from.look.clone().lerp(to.look, ease(Math.min(1, k * 1.08))), up: (from.up ?? UP).clone().lerp(to.up ?? UP, e).normalize(), lens: { fov: mix(from.lens.fov, to.lens.fov, e), sx: mix(from.lens.sx, to.lens.sx, e), sy: mix(from.lens.sy, to.lens.sy, e) } }; }
