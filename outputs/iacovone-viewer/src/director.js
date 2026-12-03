import * as THREE from 'three';

export const ease = {
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutQuart: t => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2),
  outCubic: t => 1 - Math.pow(1 - t, 3),
};

// Camera director: one tween at a time, position along a smooth curve, look-at
// target slightly ahead of the camera, and an eased field of view.
export function createDirector({ camera, controls }) {
  let tween = null;

  function curveFor(points) {
    if (points.length === 2) return new THREE.LineCurve3(points[0], points[1]);
    return new THREE.CatmullRomCurve3(points, false, 'centripetal');
  }

  function fly({ position, target, fov, duration, via = [], easing = ease.inOutCubic, lead = 0.1, onUpdate, onDone }) {
    const start = { position: camera.position.clone(), target: controls.target.clone(), fov: camera.fov };
    if (duration <= 0) {
      camera.position.copy(position); controls.target.copy(target);
      camera.fov = fov ?? camera.fov; camera.updateProjectionMatrix(); controls.update();
      tween = null; onUpdate?.(1); onDone?.(); return;
    }
    tween = {
      t0: performance.now(), duration: duration * 1000, easing, lead, onUpdate, onDone,   // seconds in, milliseconds inside
      curve: curveFor([start.position, ...via, position.clone()]),
      from: start, to: { position: position.clone(), target: target.clone(), fov: fov ?? start.fov },
    };
  }

  // Returns true while a tween is running (the render loop keeps drawing).
  function update(now = performance.now()) {
    if (!tween) return false;
    // rAF timestamps can precede performance.now() taken at fly(): clamp so the curve is never sampled outside [0,1]
    const raw = Math.max(0, Math.min(1, (now - tween.t0) / tween.duration));
    const e = tween.easing(raw);
    const eTarget = tween.easing(Math.min(1, raw * (1 + tween.lead)));   // look-at leads the camera
    camera.position.copy(tween.curve.getPoint(e));
    controls.target.lerpVectors(tween.from.target, tween.to.target, eTarget);
    const fov = THREE.MathUtils.lerp(tween.from.fov, tween.to.fov, e);
    if (Math.abs(fov - camera.fov) > 1e-3) { camera.fov = fov; camera.updateProjectionMatrix(); }
    tween.onUpdate?.(raw);
    if (raw >= 1) { const done = tween.onDone; tween = null; done?.(); }
    return true;
  }

  return { fly, update, cancel() { tween = null; }, get active() { return tween !== null; }, get progress() { return tween ? Math.min(1, (performance.now() - tween.t0) / tween.duration) : 1; },
    path: () => tween?.curve ?? null };
}
