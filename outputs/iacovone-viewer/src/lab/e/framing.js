// NX-3.4 · Framing: the lens (field of view) and its shift are computed so that the stadium fills the wanted share of the area left free by the interface. No crop of a desktop view, no distortion: it is what a shift lens does.
import * as THREE from 'three';
import { ring } from '../stadium-real.js';
const PTS = [...ring(0).filter((_, i) => i % 2 === 0).flatMap(([x, z]) => [[x, 25, z], [x, 0, z]])].map(p => new THREE.Vector3(...p));
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
/** @returns {{fov:number, sx:number, sy:number}} vertical degrees; shift in pixels (right, up) */
export function fit({ pos, look, fill, up = 0 }, { w, h, right = 0, bottom = 0, top = 0 }) {
  m.lookAt(pos, look, UP); q.setFromRotationMatrix(m).invert(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of PTS) { v.copy(p).sub(pos).applyQuaternion(q); const z = Math.max(1, -v.z), x = v.x / z, y = v.y / z; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const fw = w - right, fh = h - bottom - top, k = Math.min(fill * fw / (x1 - x0), fill <= 1 ? 0.92 * fh / (y1 - y0) : 1e9), fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(h / 2 / k)), 14, 78), K = h / 2 / Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  return { fov, sx: -right / 2 - K * (x0 + x1) / 2, sy: (bottom - top) / 2 + up * fh - K * (y0 + y1) / 2 };
}
export function applyLens(camera, { fov, sx, sy }, w, h) { camera.fov = fov; camera.aspect = w / h; if (Math.abs(sx) + Math.abs(sy) > 0.01) camera.setViewOffset(w, h, -sx, sy, w, h); else if (camera.view) camera.clearViewOffset(); camera.updateProjectionMatrix(); }
/** lowest free orbit: 8° everywhere, rising smoothly to 14.5° in front of the blocks at 0–90° (x north, z east), which would otherwise cover the lower half of the stadium. @returns largest polar angle, radians */
export const polarMax = (x, z) => { const a = Math.atan2(z, x) * 180 / Math.PI, t = Math.min(1, Math.max(0, (52 - Math.abs(a - 42)) / 24)); return 1.43 - 0.113 * t * t * (3 - 2 * t); };
