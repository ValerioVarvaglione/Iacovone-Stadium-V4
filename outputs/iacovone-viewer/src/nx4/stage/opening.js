// NX-4.1 · The opening film and its first picture. Façade and sign of the east stand from Campo B → close past the sign → up over the southern edge of the roof → the pitch → TARANTO on the east seats → exactly the main camera, already placed for the panel that comes in.
// The first frame exists twice: as a photograph of the finished model (public/nx4/poster-*) and as a camera. Both use the same frustum and the same «cover» crop, so on every screen the picture and the 3D are the same image and one can take the place of the other without being seen.
import * as THREE from 'three';
/** compositions. min = smallest width / height; low = phones on their side. size = pixels of the picture. pos, look, fov (vertical, of the picture) = first frame. mid = how near the middle of the way passes [distance from the centre, height], path, gaze = the upright way: over the roof of the east stand and the pitch, so TARANTO is read from the front before the camera backs away */
export const COMPS = [
  { k: 'steso', min: 1.5, low: true, size: [1864, 860], pos: [-92, 18, 152], look: [2, 12.5, 78], fov: 29, mid: [118, 64] },
  { k: 'ultra', min: 2, size: [2560, 1097], pos: [-96, 19, 158], look: [4, 12.5, 78], fov: 26, mid: [118, 64] },
  { k: 'largo', min: 1.5, size: [2560, 1440], pos: [-96, 19, 158], look: [1, 12.5, 78], fov: 34, mid: [118, 64] },
  { k: 'tavola', min: 1, size: [2048, 1536], pos: [-104, 22, 168], look: [-2, 12, 78], fov: 40, mid: [122, 66] },
  { k: 'tavola-v', min: 0.62, size: [1536, 2048], pos: [-84, 11, 122], look: [-7, 9, 72], fov: 54, mid: [128, 64], path: [[-16, 80, 14], [-90, 34, -80]], gaze: [[75, -26], [34, -35]] },
  { k: 'telefono', min: 0, size: [1080, 2340], pos: [-76, 9, 108], look: [-10, 7, 72], fov: 64, mid: [130, 62], path: [[-7, 80, 10], [-90, 31, -78]], gaze: [[75, -26], [34, -36]] },
];
export const compOf = (w, h) => COMPS.find(c => w / h >= c.min && (!c.low || h <= 520));
export const SECONDS = 5;
const V = a => new THREE.Vector3(...a), mix = (a, b, k) => a + (b - a) * k, clamp = k => Math.min(1, Math.max(0, k)), smooth = k => { const x = clamp(k); return x * x * x * (x * (6 * x - 15) + 10); }, turnOf = v => { const a = Math.atan2(v.z, v.x); return a < 0 ? a + 2 * Math.PI : a; };
/** lens of the first frame: the picture fills the screen and is cropped at the centre, like object-fit: cover */
export const coverLens = (c, w, h) => { const A = c.size[0] / c.size[1], T = Math.tan(c.fov / 114.59156), s = w / h; return { fov: 2 * Math.atan(s > A ? T * A / s : T) * 57.29578, sx: 0, sy: 0 }; };
/** camera at k (0…1). `end` = pose of the main camera. zoom = how much the photograph had already come closer when the 3D takes its place */
export function openingPose(k, a, end, zoom = 1) {
  const c = compOf(a.w, a.h), p0 = V(c.pos), l0 = V(c.look), L0 = coverLens(c, a.w, a.h), u = clamp(k); if (zoom !== 1) L0.fov = 2 * Math.atan(Math.tan(L0.fov / 114.59156) / zoom) * 57.29578; if (u >= 1) return { pos: end.pos.clone(), look: end.look.clone(), lens: { ...end.lens } };
  /* one gesture: leaves softly, no peak, lands softly */ const s = smooth(u), q = 1 - s;
  const a0 = turnOf(p0), a1 = turnOf(end.pos), r0 = Math.hypot(p0.x, p0.z), r1 = Math.hypot(end.pos.x, end.pos.z), an = mix(a0, a1, s), rm = 2 * c.mid[0] - (r0 + r1) / 2, ym = 2 * c.mid[1] - (p0.y + end.pos.y) / 2, r = q * q * r0 + 2 * s * q * rm + s * s * r1, y = q * q * p0.y + 2 * s * q * ym + s * s * end.pos.y;
  const over = new THREE.Vector3(-8, 5, 30), look = l0.multiplyScalar(q * q).addScaledVector(over, 2 * s * q).addScaledVector(end.look, s * s), w = smooth(s);
  const pos = c.path ? p0.multiplyScalar(q ** 3).addScaledVector(V(c.path[0]), 3 * s * q * q).addScaledVector(V(c.path[1]), 3 * s * s * q).addScaledVector(end.pos, s ** 3) : new THREE.Vector3(Math.cos(an) * r, y, Math.sin(an) * r);
  /* upright: the gaze has its own curve, so passing close to the roof does not whip it round. gaze = [heading, tilt] of the two inner handles, degrees */
  if (c.gaze) { const g = (f, t) => { const d = t.clone().sub(f), n = d.length(); return [Math.atan2(d.z, d.x), Math.asin(d.y / n), n]; }, A = g(V(c.pos), V(c.look)), B = g(end.pos, end.look), at = i => q ** 3 * A[i] + 3 * s * q * q * c.gaze[0][i] / 57.29578 + 3 * s * s * q * c.gaze[1][i] / 57.29578 + s ** 3 * B[i], h = at(0), t = at(1), n = mix(A[2], B[2], s); look.set(Math.cos(h) * Math.cos(t) * n, Math.sin(t) * n, Math.sin(h) * Math.cos(t) * n).add(pos); }
  return { pos, look, lens: { fov: mix(L0.fov, end.lens.fov, w), sx: end.lens.sx * w, sy: end.lens.sy * w } };
}
