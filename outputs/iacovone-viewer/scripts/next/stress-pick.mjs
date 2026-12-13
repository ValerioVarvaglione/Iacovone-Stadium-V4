// NX2 picking stress test (Node/V8 on the real M1 CPU; the picker is pure JS, no GPU read-back involved).
// Seat counts: real layout (15,512) and synthetic 20k/40k/60k made by tiling translated copies of the real layout (same density, wider extent).
// Compares: brute screen-space, grid screen-space, and THREE.Raycaster on one InstancedMesh per tier-chunk (R3-style, no BVH) as the baseline to beat.
import * as THREE from 'three'; import { writeFile } from 'node:fs/promises';
import { createSeatLayout } from '../../src/seat-layout.js'; import { createSeatStore } from '../../src/next/core/seat-store.js'; import { createGrid } from '../../src/next/core/spatial-grid.js'; import { createCpuPicker } from '../../src/next/core/pick-cpu.js'; import { IACOVONE } from '../../src/next/core/stadium-config.js';
const base = createSeatLayout(); const out = { when: new Date().toISOString(), machine: 'Apple M1 (Node ' + process.version + ')', note: 'CPU picking in V8; same engine as Chrome. Not a phone measurement.', runs: [] };
const poses = [
  { name: 'hero', pos: [-130, 128, 172], tgt: [0, 2, 0], fov: 38 }, { name: 'sector', pos: [-30, 20, 45], tgt: [-6, 4, 28], fov: 50 }, { name: 'close', pos: [-14, 9, 36], tgt: [-6, 3, 28], fov: 50 }, { name: 'overview-far', pos: [-420, 330, 420], tgt: [0, 0, 0], fov: 38 } ];
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
for (const target of [15512, 20000, 40000, 60000]) {
  const tiles = Math.ceil(target / base.length), seats = []; for (let t = 0; t < tiles; t++) { const dx = (t % 4) * 380, dz = Math.floor(t / 4) * 380; for (const s of base) { if (seats.length >= target) break; seats.push({ ...s, x: s.x + dx, z: s.z + dz, id: t ? `${s.id}#${t}` : s.id }); } }
  const store = createSeatStore(seats, { sectors: IACOVONE.sectors, tiers: IACOVONE.tiers });
  let t0 = performance.now(); const grid = createGrid(store.x, store.z, store.count, 6); const buildGrid = performance.now() - t0; t0 = performance.now(); const picker = createCpuPicker(store, grid); const buildPicker = performance.now() - t0;
  const bytes = ['x', 'y', 'z', 'floorY', 'yaw'].reduce((a, k) => a + (store[k]?.byteLength ?? 0), 0) + grid.items.byteLength + grid.start.byteLength;
  const row = { seats: store.count, gridCells: grid.cells, buildGridMs: +buildGrid.toFixed(2), buildPickerMs: +buildPicker.toFixed(2), coreBytes: bytes, poses: {} };
  // Raycaster baseline: per-chunk InstancedMesh with a bounding sphere, no BVH (what R3 does)
  const CH = 256, inst = []; const geo = new THREE.BoxGeometry(0.5, 0.9, 0.5); // proxy geometry: 12 tris/seat → deliberately LESS work than the real 36-tri seat, i.e. favourable to the baseline
  for (let a = 0; a < store.count; a += 4000) { const n = Math.min(4000, store.count - a), m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), n), mat = new THREE.Matrix4(); for (let k = 0; k < n; k++) { mat.makeTranslation(store.x[a + k], store.floorY[a + k] + 0.45, store.z[a + k]); m.setMatrixAt(k, mat); } m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); m.updateMatrixWorld(); inst.push(m); }
  const rc = new THREE.Raycaster(), w = 1440, h = 900;
  for (const p of poses) {
    const cam = new THREE.PerspectiveCamera(p.fov, w / h, 0.3, 4200); cam.position.set(...p.pos); cam.lookAt(...p.tgt); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements;
    const N = 300, pts = Array.from({ length: N }, (_, i) => [((i * 0.6180339887) % 1) * w, ((i * 0.7548776662) % 1) * h]); const r = { brute: [], grid: [], raycaster: [] }; let mismatch = 0, hits = 0, zooms = 0, tested = [];
    for (const [px, py] of pts) {
      let t = performance.now(); const a = picker.pickBrute(vp, w, h, px, py, { out: {} }); r.brute.push(performance.now() - t);
      t = performance.now(); const b = picker.pickGrid(vp, w, h, px, py, { out: {} }); r.grid.push(performance.now() - t); tested.push(b.candidates);
      if (a.index !== b.index) mismatch++; if (b.kind === 'seat') hits++; if (b.kind === 'zoom') zooms++;
    }
    if (target <= 40000) for (const [px, py] of pts.slice(0, 120)) { rc.setFromCamera(new THREE.Vector2(px / w * 2 - 1, 1 - py / h * 2), cam); const t = performance.now(); rc.intersectObjects(inst, false); r.raycaster.push(performance.now() - t); }
    const f = a => a.length ? { p50: +pct(a, .5).toFixed(3), p95: +pct(a, .95).toFixed(3), max: +Math.max(...a).toFixed(3) } : null;
    // marquee (screen rectangle 300x200 px)
    const mq = []; for (let i = 0; i < 20; i++) { const t = performance.now(); picker.inRect(vp, w, h, 400 + i * 10, 300, 700 + i * 10, 500); mq.push(performance.now() - t); }
    row.poses[p.name] = { brute: f(r.brute), grid: f(r.grid), raycasterNoBVH: f(r.raycaster), marquee: f(mq), gridVsBruteMismatches: mismatch, pointsHitSeat: hits, pointsZoomHint: zooms, avgCandidatesAfterCulling: +(tested.reduce((a, b) => a + b, 0) / tested.length).toFixed(1) };
  }
  out.runs.push(row); console.log(target, JSON.stringify(Object.fromEntries(Object.entries(row.poses).map(([k, v]) => [k, { brute: v.brute.p95, grid: v.grid.p95, ray: v.raycasterNoBVH?.p95 ?? null, mm: v.gridVsBruteMismatches }]))));
}
await writeFile('../../docs/next-experience/nx2/stress-pick.json', JSON.stringify(out, null, 2)); console.log('written');
