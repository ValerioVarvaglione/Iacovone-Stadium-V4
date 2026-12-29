// NX · Pointer interaction: hover (mouse), tap-to-select, drag/pinch guard, marquee multi-select (Shift+drag, desktop), keyboard navigation between seats.
// The camera owns drag/pinch/wheel; this module only turns a CLEAN tap into a seat action. A tap never selects when: the pointer moved beyond the drag threshold (9 px finger / 4 px mouse),
// a second finger touched, it lasted > 600 ms, or it was the touch that interrupted a camera flight.
import * as THREE from 'three';
import { Status } from '../core/seat-store.js';

export function createInteraction({ dom, camera, nxCam, picker, store, selection, instances, occluders = [], onHover, onTapSeat, onTapEmpty, onZoomRequest, onMarquee, getViewport }) {
  const vp = new THREE.Matrix4(), ray = new THREE.Raycaster(), tmp = new THREE.Vector3(); ray.firstHitOnly = true; let hover = -1, down = null, maxPointers = 0, active = 0, flightWasActive = false, lastHoverAt = 0;
  const projectView = () => { camera.updateMatrixWorld(); vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); return vp.elements; };
  const rect = () => dom.getBoundingClientRect();
  /** is the straight line camera→seat blocked by structure? (only the best candidate is tested: a handful of rays per tap) */
  const blockers = () => typeof occluders === 'function' ? occluders() : occluders;   // live list: the model streams in AFTER this module is created, and what is opaque changes with the camera
  function occluded(i, occ = blockers()) {
    if (!occ.length) return false; tmp.set(store.x[i], store.floorY[i] + 0.6, store.z[i]); const d = camera.position.distanceTo(tmp); ray.set(camera.position, tmp.clone().sub(camera.position).normalize()); ray.near = 0.3; ray.far = d - 0.5;
    return ray.intersectObjects(occ, false).length > 0;
  }
  function pick(clientX, clientY, { finger = false } = {}) {
    const r = rect(), px = clientX - r.left, py = clientY - r.top, v = projectView(); let out = null;
    const tol = finger ? 26 : 16; const skip = new Set();
    const chunkVisible = i => instances.visibleSeat(i) && !skip.has(i);
    for (let k = 0; k < 4; k++) {
      out = picker.pickGrid(v, r.width, r.height, px, py, { tolPx: tol, minHitPx: finger ? 4 : 3, filter: chunkVisible, out: {} });
      if (out.index < 0 || out.kind === 'zoom') break;                 // zoom targets are far: no occlusion test (the camera will get closer first)
      if (!occluded(out.index)) break; skip.add(out.index); out = { kind: 'none', index: -1 };
    }
    return out;
  }
  function setHover(i) { if (i === hover) return; if (hover >= 0) instances.setFlag(hover, 1, false); hover = i; if (i >= 0) instances.setFlag(i, 1, true); onHover?.(i); }
  dom.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return; if (down) { if (down.marquee) onMarquee?.({ x0: down.x, y0: down.y, x1: e.clientX, y1: e.clientY, live: true }); return; }
    const now = performance.now(); if (now - lastHoverAt < 28 || nxCam.flying || nxCam.mode === 'seat') return; lastHoverAt = now;
    const r = pick(e.clientX, e.clientY); setHover(r.kind === 'seat' ? r.index : -1); if (r.kind === 'seat') onHover?.(r.index, e.clientX, e.clientY); else onHover?.(-1);
  }, { passive: true });
  dom.addEventListener('pointerleave', () => setHover(-1), { passive: true });
  /** forget a gesture whose release never arrived (window switch, dialog): without this, taps stay dead until reload */
  const reset = () => { if (down?.marquee) nxCam.controls.enabled = nxCam.mode !== 'seat'; down = null; active = 0; maxPointers = 0; };
  addEventListener('blur', reset);
  dom.addEventListener('pointerdown', e => {
    if (e.isPrimary) reset();                                          // a new primary pointer means no other one is down
    try { dom.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }   // the release comes back here even over a button or the sheet
    active++; maxPointers = Math.max(maxPointers, active); flightWasActive = nxCam.flying;
    if (active === 1) { down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false, touch: e.pointerType === 'touch', marquee: e.shiftKey && e.pointerType !== 'touch', flight: flightWasActive }; if (down.marquee) nxCam.controls.enabled = false; }
  }, { capture: true, passive: true });
  dom.addEventListener('pointermove', e => { if (down && !down.moved) { const lim = down.touch ? 9 : 4; if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > lim) down.moved = true; } }, { passive: true });
  const finish = e => {
    active = Math.max(0, active - 1); if (active > 0 || !down) { if (active === 0) { down = null; maxPointers = 0; } return; }
    const d = down, multi = maxPointers > 1, dt = performance.now() - d.t; down = null; maxPointers = 0; if (d.marquee) { nxCam.controls.enabled = nxCam.mode !== 'seat'; onMarquee?.({ x0: d.x, y0: d.y, x1: e.clientX, y1: e.clientY, live: false }); return; }
    if (e.type === 'pointercancel' || d.moved || multi || dt > 600 || d.flight || nxCam.mode === 'seat') return;
    const r = pick(e.clientX, e.clientY, { finger: d.touch });
    if (r.kind === 'seat') onTapSeat?.(r.index, { x: e.clientX, y: e.clientY, touch: d.touch }); else if (r.kind === 'zoom') onZoomRequest?.(r.index); else onTapEmpty?.();
  };
  dom.addEventListener('pointerup', finish, { passive: true }); dom.addEventListener('pointercancel', finish, { passive: true });
  /** screen rectangle → available seats (Shift+drag) */
  function marqueeSeats(x0, y0, x1, y1, { max = 6, ms = 400 } = {}) {
    const r = rect(), v = projectView(); const all = picker.inRect(v, r.width, r.height, Math.min(x0, x1) - r.left, Math.min(y0, y1) - r.top, Math.max(x0, x1) - r.left, Math.max(y0, y1) - r.top, []);
    if (!all.length) return all;
    // only seats the camera can actually SEE: nearest first, each tested against the structure (bounded work: `ms` time budget)
    const cp = camera.position, d2 = i => (store.x[i] - cp.x) ** 2 + (store.floorY[i] - cp.y) ** 2 + (store.z[i] - cp.z) ** 2;
    const order = Array.from(all, i => i).filter(i => !selection.has(i)).sort((a, b) => d2(a) - d2(b)), out = [], occ = blockers(); let n = 0, t0 = performance.now();
    const late = () => (++n & 31) === 0 && performance.now() - t0 > ms;
    const take = i => { if (out.includes(i) || !instances.visibleSeat(i) || occluded(i, occ)) return false; out.push(i); return true; };
    for (const i of order) { if (out.length >= max) break; if (late()) { out.truncated = true; break; } take(i); }
    if (out.truncated && !out.length) {   // every near seat is hidden (from the panorama: under the roof): probe the whole rectangle, then fill around the first visible seat
      t0 = performance.now(); let a = -1; for (let k = 0; k < order.length && a < 0 && !late(); k += 17) if (take(order[k])) a = order[k];
      if (a >= 0) { out.truncated = false; const da = i => (store.x[i] - store.x[a]) ** 2 + (store.floorY[i] - store.floorY[a]) ** 2 + (store.z[i] - store.z[a]) ** 2; for (const i of order.slice().sort((p, q) => da(p) - da(q))) { if (out.length >= max || late()) break; take(i); } }
    }
    return out;
  }
  return { pick, setHover, marqueeSeats, get hover() { return hover; }, projectView };
}
