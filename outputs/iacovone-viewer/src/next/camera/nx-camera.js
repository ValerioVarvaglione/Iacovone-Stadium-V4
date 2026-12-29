// NX · Camera Engine v1. Evolves the R3 `director` (kept as the low-level flight kernel: arc-length spline, velocity-continuous redirects, stall guard, C2 profiles) with:
//   · continuous free navigation (OrbitControls with zoom-to-cursor, pan, pinch) bounded to the bowl volume, no mandatory steps;
//   · surface-aware clamping (the camera never goes under the stands' tread surface);
//   · a pose stack: entering a seat view remembers where the user was; `exitSeat()` flies back along the same approach (no teleport, no orientation jump);
//   · every flight is interruptible by any user input (pointer/wheel/touch/key) and keeps the current selection untouched (the camera never owns the selection).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createDirector } from '../../director.js';
import { createGrid } from '../core/spatial-grid.js';

export const EYE_HEIGHT = 1.18;     // metres above the tread: seated spectator (same value as R3, kept for continuity)
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function createNxCamera({ camera, dom, store, pitchCenter = V(0, 1.2, 0), onChange = () => {}, reducedMotion = false, bounds = { x: 260, z: 260, yMax: 60 } }) {
  const controls = new OrbitControls(camera, dom);
  const dir = createDirector({ camera, controls, now: () => performance.now() });
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.09, zoomToCursor: true, screenSpacePanning: true, minDistance: 3.5, maxDistance: 560, maxPolarAngle: THREE.MathUtils.degToRad(84), rotateSpeed: 0.7, zoomSpeed: 0.9, panSpeed: 0.9 });
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  // surface height field (tread top per 4 m cell) so free navigation never dips under the stands
  const hg = createGrid(store.x, store.z, store.count, 4), top = new Float32Array(hg.cells);
  for (let i = 0; i < store.count; i++) top[hg.cellOf[i]] = Math.max(top[hg.cellOf[i]], store.floorY[i]);
  const surfaceY = (x, z) => { let best = 0; const cx = Math.floor((x - hg.minX) / hg.cell), cz = Math.floor((z - hg.minZ) / hg.cell); for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const X = cx + dx, Z = cz + dz; if (X < 0 || Z < 0 || X >= hg.nx || Z >= hg.nz) continue; best = Math.max(best, top[Z * hg.nx + X]); } return best; };
  let mode = 'explore', seatIndex = -1, home = null; const stack = []; let lookYaw = 0, lookPitch = 0, baseFov = camera.fov;
  const listeners = { mode: new Set() }; const setMode = m => { if (m !== mode) { mode = m; listeners.mode.forEach(f => f(m, seatIndex)); } };
  /* any input stops a flight. In the seat view the flight is COMPLETED at once: the camera must never stay outside while the UI says "Vista dal posto" */
  const stop = () => { if (!dir.active) return; dir.cancel(); if (mode === 'seat') snapToSeat(); else controls.enabled = true; };
  const wake = () => { stop(); onChange(); };
  for (const type of ['pointerdown', 'wheel', 'touchstart', 'keydown']) (type === 'keydown' ? window : dom).addEventListener(type, wake, { capture: true, passive: true });
  controls.addEventListener('change', onChange);

  const eyeOf = i => { const f = V(-Math.sin(store.yaw[i]), 0, -Math.cos(store.yaw[i])); const p = V(store.x[i], store.floorY[i] + EYE_HEIGHT, store.z[i]); return { position: p, facing: f }; };
  function seatPose(i, aspect = camera.aspect) {
    const { position, facing } = eyeOf(i);
    const aim = pitchCenter.clone().multiplyScalar(0.7).addScaledVector(position.clone().addScaledVector(facing, 45).setY(1.2), 0.3);
    const forward = aim.sub(position).normalize();
    return { position, target: position.clone().addScaledVector(forward, 0.3), aim: position.clone().addScaledVector(forward, 40), fov: aspect < 0.8 ? 82 : 64 };
  }
  /** waypoint on the pitch side of the seat, above the stand: the approach and the way back never cross the stand body */
  function approachOf(i) { const radial = V(store.x[i], 0, store.z[i]).normalize(); return V(store.x[i], store.floorY[i] + 11, store.z[i]).addScaledVector(radial, -15); }
  const dur = (a, b, base = 0.9, per = 0.004, max = 1.9) => reducedMotion ? 0 : Math.min(max, base + a.distanceTo(b) * per);
  function fly(pose, { duration, via = [], onDone } = {}) {
    controls.enabled = false;
    dir.fly({ position: pose.position, target: pose.target, aim: pose.aim ?? pose.target, fov: pose.fov ?? camera.fov, duration: duration ?? dur(camera.position, pose.position), via, quintic: true, level: true, stallGuard: 40, minDuration: 0.5, fovWithRotation: true,
      onDone: () => { controls.enabled = mode !== 'seat'; controls.update(); onChange(); onDone?.(); } });
    onChange();
  }
  function enterSeat(i) {
    if (mode === 'seat') { seatIndex = i; return flyToSeat(i, false); }
    stack.push({ position: camera.position.clone(), target: controls.target.clone(), fov: camera.fov });
    seatIndex = i; flyToSeat(i, true);
  }
  function flyToSeat(i, fromExplore) {
    const pose = seatPose(i), via = [approachOf(i)];
    if (!fromExplore && camera.position.distanceTo(pose.position) < 45) via.length = 0;       // seat → neighbouring seat: a short glide, no detour
    controls.minDistance = 0.05; controls.maxDistance = 0.6; setMode('seat'); lookYaw = lookPitch = 0; baseFov = pose.fov;
    fly(pose, { duration: reducedMotion ? 0 : via.length ? Math.min(2.0, 1.0 + camera.position.distanceTo(pose.position) * 0.0035) : 0.7, via, onDone: () => { controls.enabled = false; } });
  }
  function snapToSeat() {
    const pose = seatPose(seatIndex); camera.position.copy(pose.position); camera.fov = pose.fov; camera.updateProjectionMatrix(); camera.lookAt(pose.aim); controls.target.copy(pose.target); controls.enabled = false; baseSet = false;
  }
  function exitSeat() {
    if (mode !== 'seat') return; const back = stack.pop() ?? home; const i = seatIndex; controls.minDistance = 3.5; controls.maxDistance = 560;
    setMode('explore'); seatIndex = -1;
    const pose = { position: back.position.clone(), target: back.target.clone(), aim: back.target.clone(), fov: back.fov };
    fly(pose, { duration: reducedMotion ? 0 : 1.15, via: i >= 0 ? [approachOf(i)] : [] });
  }
  /** progressive zoom: fly towards a world point, stopping at `stop` metres, keeping the current viewing direction (no re-orientation jump) */
  const avoid = [];            // {x,y,z,r}: keep-out spheres (floodlights) for zoom destinations
  function zoomTo(point, { stop = 22, elevation = 0.5 } = {}) {
    const d0 = camera.position.distanceTo(point); if (d0 <= stop * 1.05) return false;
    // approach from the PITCH side of the target (seats face the pitch: their fronts read best, and the roof/outer ring is never between camera and seats), blended 25 % with the current bearing so the move stays natural
    const inward = V(-point.x, 0, -point.z); if (inward.lengthSq() < 1) inward.set(0, 0, 1); inward.normalize();
    const cur = V(camera.position.x - point.x, 0, camera.position.z - point.z).normalize(); const h = inward.multiplyScalar(0.75).addScaledVector(cur, 0.25).normalize();
    const p = V(point.x + h.x * Math.cos(elevation) * stop, point.y + Math.sin(elevation) * stop, point.z + h.z * Math.cos(elevation) * stop); p.y = Math.max(p.y, surfaceY(p.x, p.z) + 2.5);
    for (const a of avoid) { const dx = p.x - a.x, dy = p.y - a.y, dz = p.z - a.z, d = Math.hypot(dx, dy, dz); if (d < a.r) { const k = a.r / Math.max(d, 0.01); p.set(a.x + dx * k, a.y + dy * k, a.z + dz * k); } }   // never end a zoom inside a floodlight's glare
    fly({ position: p, target: point.clone(), fov: Math.min(camera.fov, 50) }, { duration: dur(camera.position, p, 0.7, 0.0028, 1.4) }); return true;
  }
  function frame(indexes, { margin = 1.5 } = {}) {
    if (!indexes.length) return; const box = new THREE.Box3(); for (const i of indexes) box.expandByPoint(V(store.x[i], store.floorY[i] + 0.5, store.z[i]));
    const c = box.getCenter(V()), r = Math.max(6, box.getSize(V()).length() * 0.5 * margin); const dirv = camera.position.clone().sub(controls.target).normalize(); dirv.y = Math.max(dirv.y, 0.4); dirv.normalize();
    const dist = r / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 0.9 + 10; const p = c.clone().addScaledVector(dirv, dist); p.y = Math.max(p.y, surfaceY(p.x, p.z) + 3);
    fly({ position: p, target: c, fov: camera.fov }, { duration: dur(camera.position, p, 0.6, 0.002, 1.1) });
  }
  function setHome(pose) { home = { position: pose.position.clone(), target: pose.target.clone(), fov: pose.fov }; }
  function goHome({ instant = false } = {}) { if (mode === 'seat') { stack.length = 0; stack.push(home); return exitSeat(); } fly({ ...home, aim: home.target }, { duration: instant || reducedMotion ? 0 : 1.2 }); }
  /** seat-view free look: drag = yaw/pitch (clamped), wheel/pinch = fov. Position never changes. */
  function look(dx, dy) { if (mode !== 'seat' || dir.active) return; const K = 1.6 * THREE.MathUtils.degToRad(camera.fov) / Math.max(innerHeight, 400);   /* ≈ 1.6× the finger/mouse travel on screen, at any screen size and zoom */ lookYaw = THREE.MathUtils.clamp(lookYaw - dx * K, -1.9, 1.9); lookPitch = THREE.MathUtils.clamp(lookPitch - dy * K, -0.7, 0.55); applyLook(); }
  const base = new THREE.Quaternion(), qy = new THREE.Quaternion(), qp = new THREE.Quaternion(); let baseSet = false;
  function applyLook() { if (!baseSet) return; qy.setFromAxisAngle(V(0, 1, 0), lookYaw); qp.setFromAxisAngle(V(1, 0, 0), lookPitch); camera.quaternion.copy(base).premultiply(qy).multiply(qp); controls.target.copy(camera.position).add(V(0, 0, -0.3).applyQuaternion(camera.quaternion)); onChange(); }
  function zoomFov(f) { if (mode !== 'seat') return; camera.fov = THREE.MathUtils.clamp(baseFov * f, 28, 88); camera.updateProjectionMatrix(); onChange(); }
  function update(now = performance.now()) {
    const flying = dir.update(now);
    if (mode === 'seat' && !flying) { if (!baseSet) { base.copy(camera.quaternion); baseSet = true; lookYaw = lookPitch = 0; } return false; }
    if (mode === 'seat' && flying) baseSet = false;
    if (!flying && mode === 'explore') {
      const moved = controls.update();
      const t = controls.target, b = bounds; const cx = THREE.MathUtils.clamp(t.x, -b.x, b.x), cz = THREE.MathUtils.clamp(t.z, -b.z, b.z), cy = THREE.MathUtils.clamp(t.y, -2, b.yMax);
      if (cx !== t.x || cz !== t.z || cy !== t.y) { const d = V(cx - t.x, cy - t.y, cz - t.z); t.add(d); camera.position.add(d); }
      const floor = surfaceY(camera.position.x, camera.position.z) + 2.2; if (camera.position.y < floor) camera.position.y = floor;
      return moved;
    }
    return flying;
  }
  return { avoid, camera, controls, director: dir, update, fly, enterSeat, exitSeat, zoomTo, frame, setHome, goHome, look, zoomFov, seatPose, approachOf, eyeOf, surfaceY,
    get baseFov() { return baseFov; }, get mode() { return mode; }, get seat() { return seatIndex; }, get flying() { return dir.active; }, get stackDepth() { return stack.length; },
    onMode: f => { listeners.mode.add(f); return () => listeners.mode.delete(f); },
    cancel() { stop(); controls.enabled = mode !== 'seat'; } };
}
