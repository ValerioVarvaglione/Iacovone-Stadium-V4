/* V10 interior experiment (?int=v10, dev server / LAN preview only). Viewer-side companion of outputs/v10-experiment/stages/stage20_interior_v10.py.
   Hooks in scene-3d.js: `INT_V10?.tuneModel(stadium)` before the seats are created, `INT_V10?.widenSeats(seats)` right after.
   - widenSeats: the real seats are contiguous (≈ 0.5 m pitch) but the layout places one every 0.9 m (ids/positions untouched), which reads as "dots on dark ground" (V10_INTERIOR_ANALYSIS.md).
     The SHARED seat geometries are stretched along the row (x) per level of detail: positions/ids/instances are NOT touched. Factors are ESTIMATED visual compensation, not a real seat width.
   - tuneModel: net panels do not write depth (alpha-blended net must not hide what is behind it). */
import * as THREE from 'three';

export const SEAT_WIDTH = { lod0: 1.2, lod1: 1.7, lod2: 1.78 };       // 0.5 m shell -> 0.65 / 0.85 / 0.89 m on a 0.9 m pitch
export function widenSeats(seatRenderer, factors = SEAT_WIDTH) {
  const k = [factors.lod0, factors.lod1, factors.lod2], done = new Set();
  for (const mesh of seatRenderer.bodies) {
    const g = mesh.geometry; if (done.has(g)) continue; done.add(g);
    const f = k[mesh.userData.level] ?? 1, p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      p.setX(i, p.getX(i) * f);
      if (n) { const nx = n.getX(i) / f, ny = n.getY(i), nz = n.getZ(i), l = Math.hypot(nx, ny, nz) || 1; n.setXYZ(i, nx / l, ny / l, nz / l); }
    }
    p.needsUpdate = true; if (n) n.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere();
  }
  for (const mesh of seatRenderer.bodies) mesh.computeBoundingSphere();
}
export function tuneModel(stadium) {
  stadium.traverse(object => {
    if (!object.isMesh) return;
    for (const m of Array.isArray(object.material) ? object.material : [object.material]) {
      if (m?.name === 'V10I_goal_net') { m.depthWrite = false; m.transparent = true; m.side = THREE.DoubleSide; }
    }
  });
}
