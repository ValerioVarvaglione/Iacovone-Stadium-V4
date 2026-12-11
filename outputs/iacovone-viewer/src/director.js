import * as THREE from 'three';

export const ease = {
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutQuart: t => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2),
  outCubic: t => 1 - Math.pow(1 - t, 3),
  /* Cinematic reveal: the camera is already gliding on the first frame (slope 0.65 of the mean speed, no stall), peaks mid-way and ends at rest
     with a long, soft deceleration. C1-continuous: no jerk at either end. */
  reveal: t => speedProfile(t, 0.65),
};

/*
 Camera director — the single controller that moves the camera during a flight.
 (OrbitControls only handles the user's own orbit/zoom between flights; it is not updated while a flight runs.)

 - Position follows one continuous 3D curve (centripetal Catmull-Rom, sampled by arc length).
 - The look-at point follows its own curve, slightly ahead of the camera, so the view direction stays coherent.
 - Orientation is a quaternion: slerped from the orientation the camera had at take-off towards the
   look-at orientation, so a flight never starts with a sudden rotation.
 - Progress along the curve is a cubic Hermite speed profile: it starts at the speed the camera has right now
   (zero at rest) and ends at rest. Replacing a flight while the camera is moving therefore keeps the velocity
   continuous: no stop, no jump; reversing becomes a smooth turn-around.
 - Flights are time-based, so frame rate only changes smoothness, never duration.
*/
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** s(t) of a cubic Hermite with s(0)=0, s(1)=1, s'(0)=m0, s'(1)=0 (m0 in units of "path per flight"). */
export function speedProfile(t, m0 = 0) {
  const t2 = t * t, t3 = t2 * t;
  return (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2);
}
/** Largest m0 for which s(t) stays monotonic (no backwards motion at take-off). */
export const MAX_TAKEOFF_SLOPE = 3;

export function createDirector({ camera, controls, now: clock = () => performance.now() }) {
  let tween = null;
  const lastPos = camera.position.clone(); let lastTime = null;
  const velocity = new THREE.Vector3();             // metres per second
  const lastQuat = camera.quaternion.clone(); let angSpeed = 0;      // radians per second
  const lookMatrix = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0), qa = new THREE.Quaternion();

  const lookQuat = (position, target, out) => {
    if (position.distanceToSquared(target) < 1e-8) return out.copy(camera.quaternion);
    return out.setFromRotationMatrix(lookMatrix.lookAt(position, target, up));
  };
  const curveFor = points => {
    if (points.length === 2) return new THREE.LineCurve3(points[0], points[1]);
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal'); curve.arcLengthDivisions = 400; return curve;
  };
  const targetCurveFor = points => points.length === 2 ? new THREE.LineCurve3(points[0], points[1]) : new THREE.CatmullRomCurve3(points, false, 'centripetal');

  function fly({ position, target, aim = target, fov, duration, via = [], targetVia = [], easing = null, lead = 0.08, frame = 0, subject = null, minDuration = 0.9, carry = 1, onUpdate, onDone }) {
    const start = { position: camera.position.clone(), target: controls.target.clone(), fov: camera.fov, quaternion: camera.quaternion.clone() };
    if (duration <= 0) {
      camera.position.copy(position); controls.target.copy(target);
      camera.fov = fov ?? camera.fov; camera.updateProjectionMatrix(); camera.lookAt(aim);
      tween = null; velocity.set(0, 0, 0); onUpdate?.(1); onDone?.(); return;
    }
    const points = [start.position, ...via.map(p => p.clone()), position.clone()];
    // Velocity continuity: when replacing a flight in progress, leave along the current direction of travel at the current speed.
    const speed = velocity.length();
    let m0 = 0;
    if (tween && speed > 0.5) {
      const chord = start.position.distanceTo(position);
      if (carry > 0) points.splice(1, 0, start.position.clone().addScaledVector(velocity, Math.min(0.4, 0.25 * chord / speed) * carry));   // carry: 1 = V9; the ?cam=fast flights use less so a quick redirect does not overshoot
    }
    const curve = curveFor(points), length = Math.max(curve.getLength(), 1e-3);
    let t0 = clock();
    if (tween && speed > 0.5) {
      // Slope at take-off (path fraction per flight) = speed · duration / length, along the curve tangent.
      // If the camera is faster than a monotonic profile allows, shorten the flight instead of braking abruptly.
      const along = Math.max(0, velocity.dot(curve.getTangentAt(0)));
      if (along * duration / length > MAX_TAKEOFF_SLOPE) duration = Math.max(minDuration, Math.min(duration, MAX_TAKEOFF_SLOPE * length / along));   // minDuration: 0.9 s (V9 flights are all longer); the ?cam=fast flights pass a shorter floor
      m0 = Math.min(MAX_TAKEOFF_SLOPE, along * duration / length);
      t0 = lastTime ?? t0;                         // the camera was at the start point at the last frame: no stalled frame
    }
    // Angular continuity: the orientation has its own take-off slope, matched to the current rotation rate.
    const endQuat = lookQuat(position, aim, new THREE.Quaternion()), theta = start.quaternion.angleTo(endQuat);
    const m0q = tween && angSpeed > 0.02 && theta > 1e-3 ? Math.min(MAX_TAKEOFF_SLOPE, angSpeed * duration / theta) : 0;
    tween = {
      t0, duration: duration * 1000, m0q, lead, onUpdate, onDone, easing, m0,
      curve, targetCurve: targetCurveFor([start.target, ...targetVia.map(p => p.clone()), target.clone()]),
      from: start, to: { position: position.clone(), target: target.clone(), fov: fov ?? start.fov },
      endQuat, frame, subject: subject ? subject.clone() : null, length, raw: 0,
    };
  }

  const profile = (t, tw) => tw.easing && tw.m0 === 0 ? tw.easing(t) : speedProfile(t, tw.m0);

  // Returns true while a flight is running (the render loop keeps drawing).
  function update(now = clock()) {
    if (lastTime !== null && now > lastTime && tween) {
      const dt = (now - lastTime) / 1000;
      velocity.lerp(camera.position.clone().sub(lastPos).divideScalar(dt), 0.6);
      angSpeed += (camera.quaternion.angleTo(lastQuat) / dt - angSpeed) * 0.6;
    } else if (!tween) { velocity.set(0, 0, 0); angSpeed = 0; }
    lastTime = now; lastPos.copy(camera.position); lastQuat.copy(camera.quaternion);
    if (!tween) return false;
    // rAF timestamps can precede the clock read at fly(): clamp so the curve is never sampled outside [0,1]
    const raw = Math.max(0, Math.min(1, (now - tween.t0) / tween.duration));
    tween.raw = raw;
    const s = Math.min(1, Math.max(0, profile(raw, tween)));
    const sLead = Math.min(1, Math.max(0, profile(Math.min(1, raw * (1 + tween.lead)), tween)));
    tween.curve.getPointAt(s, camera.position);
    tween.targetCurve.getPointAt(sLead, controls.target);
    const fov = THREE.MathUtils.lerp(tween.from.fov, tween.to.fov, s);
    if (Math.abs(fov - camera.fov) > 1e-3) { camera.fov = fov; camera.updateProjectionMatrix(); }
    // Orientation: geodesic (quaternion) interpolation from the take-off orientation to the destination orientation,
    // paced by the same speed profile as the position. The angular rate is bounded by the total angle, never by how
    // close the look-at point happens to be to the camera; a pull towards the look-at point keeps the subject framed.
    const sq = Math.min(1, Math.max(0, tween.m0q ? speedProfile(raw, tween.m0q) : s));
    camera.quaternion.slerpQuaternions(tween.from.quaternion, tween.endQuat, sq);
    // `subject` (e.g. the pitch centre) stays in frame mid-flight: the pull is zero at both ends and when the camera is close to it.
    if (tween.subject) {
      const pull = tween.frame * Math.sin(Math.PI * sq) * smooth(15, 45, camera.position.distanceTo(tween.subject));
      if (pull > 1e-3) { lookQuat(camera.position, tween.subject, qa); camera.quaternion.slerp(qa, pull); }
    }
    tween.onUpdate?.(raw);
    if (raw >= 1) {
      camera.position.copy(tween.to.position); controls.target.copy(tween.to.target);
      camera.fov = tween.to.fov; camera.updateProjectionMatrix(); camera.quaternion.copy(tween.endQuat);
      const done = tween.onDone; tween = null; velocity.set(0, 0, 0); angSpeed = 0; done?.();
    }
    return true;
  }

  return {
    fly, update,
    cancel() { tween = null; velocity.set(0, 0, 0); angSpeed = 0; },
    get active() { return tween !== null; },
    get progress() { return tween ? tween.raw : 1; },
    get speed() { return velocity.length(); },
    get velocity() { return velocity; },
    path: () => tween?.curve ?? null,
  };
}
