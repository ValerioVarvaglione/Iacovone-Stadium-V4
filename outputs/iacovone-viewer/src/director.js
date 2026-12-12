import * as THREE from 'three';

export const ease = {
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutQuart: t => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2),
  outCubic: t => 1 - Math.pow(1 - t, 3),
  /* Cinematic reveal: the camera is already gliding on the first frame (slope 0.65 of the mean speed, no stall), peaks mid-way and ends at rest
     with a long, soft deceleration. C1-continuous: no jerk at either end. */
  reveal: t => speedProfile(t, 0.65),
  /* R3 motion profiles: C2 at both ends (zero velocity AND zero acceleration), peak speed 1.9x the mean (inOutCubic: 3x, with a step in acceleration mid-way). */
  smootherstep: t => t * t * t * (t * (6 * t - 15) + 10),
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
/** Quintic Hermite (R3): s(0)=0, s'(0)=m0, s''(0)=0, s(1)=1, s'(1)=0, s''(1)=0 — velocity continuous at a redirect AND no acceleration step at the end. Monotonic for m0 <= 2.3. */
export function speedProfile5(t, m0 = 0) {
  const t2 = t * t, t3 = t2 * t, t4 = t3 * t, t5 = t4 * t;
  return m0 * (t - 6 * t3 + 8 * t4 - 3 * t5) + (10 * t3 - 15 * t4 + 6 * t5);
}
export const MAX_TAKEOFF_SLOPE5 = 2.2;
/** Regularised incomplete beta I_t(a,b) as an easing: speed ~ t^(a-1) (1-t)^(b-1). a,b >= 2 give zero take-off/landing velocity; a,b >= 3 also zero acceleration there
    (C2). a < b = the peak comes early and the landing is long (responsive, quick-in/soft-out). Tabulated once (Hermite interpolation with the exact slope), so any a,b are free. */
export function betaEase(a, b, n = 512) {
  const pdf = t => Math.pow(t, a - 1) * Math.pow(1 - t, b - 1), c = new Float64Array(n + 1);
  for (let i = 1; i <= n; i++) { const x0 = (i - 1) / n, x1 = i / n, xm = (x0 + x1) / 2; c[i] = c[i - 1] + (pdf(x0) + 4 * pdf(xm) + pdf(x1)) / 6 / n; }   // Simpson per cell
  const total = c[n]; for (let i = 0; i <= n; i++) c[i] /= total;
  return t => {
    if (t <= 0) return 0; if (t >= 1) return 1;
    const x = t * n, i = Math.min(n - 1, Math.floor(x)), u = x - i, h = 1 / n, m0 = pdf(i / n) / total * h, m1 = pdf((i + 1) / n) / total * h;
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * c[i] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * c[i + 1] + (u3 - u2) * m1;
  };
}

/** Roll-free orientation from a forward vector: yaw about +y, pitch about the camera's x axis (three's YXZ order, forward = -z). */
export function yawPitchOf(forward) {
  return { yaw: Math.atan2(-forward.x, -forward.z), pitch: Math.asin(THREE.MathUtils.clamp(forward.y, -1, 1)) };
}
/** Shortest signed angular difference b - a, in (-pi, pi]. */
export const angleDelta = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; else if (d <= -Math.PI) d += Math.PI * 2; return d; };

/** Camera path on a circular arc about a vertical axis through `pivot` (cylindrical interpolation: azimuth sweeps the short way, radius and height change smoothly).
    It is a THREE.Curve, so the director samples it by arc length exactly like the spline paths. `swell` (>= 0) adds that fraction of radius mid-way (keeps the whole structure in frame). */
export class OrbitCurve extends THREE.Curve {
  constructor(from, to, pivot, swell = 0) {
    super(); this.pivot = pivot.clone(); this.swell = swell; this.arcLengthDivisions = 400;
    const a = from.clone().sub(pivot), b = to.clone().sub(pivot);
    this.r0 = Math.hypot(a.x, a.z); this.r1 = Math.hypot(b.x, b.z); this.y0 = a.y; this.y1 = b.y;
    this.phi0 = Math.atan2(a.z, a.x); this.dphi = angleDelta(this.phi0, Math.atan2(b.z, b.x));
    this.from = from.clone(); this.to = to.clone();
  }
  getPoint(u, target = new THREE.Vector3()) {
    if (u <= 0) return target.copy(this.from); if (u >= 1) return target.copy(this.to);
    const phi = this.phi0 + this.dphi * u, k = u * u * (3 - 2 * u);               // radius and height ease like smoothstep: tangent along the arc at both ends
    const r = this.r0 + (this.r1 - this.r0) * k, bulge = 1 + this.swell * Math.sin(Math.PI * u);
    return target.set(this.pivot.x + r * bulge * Math.cos(phi), this.pivot.y + this.y0 + (this.y1 - this.y0) * k, this.pivot.z + r * bulge * Math.sin(phi));
  }
}

export function createDirector({ camera, controls, now: clock = () => performance.now() }) {
  let tween = null;
  const lastPos = camera.position.clone(); let lastTime = null;
  const velocity = new THREE.Vector3();             // metres per second
  const lastQuat = camera.quaternion.clone(); let angSpeed = 0;      // radians per second
  const lookMatrix = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0), qa = new THREE.Quaternion(), euler = new THREE.Euler();

  const lookQuat = (position, target, out) => {
    if (position.distanceToSquared(target) < 1e-8) return out.copy(camera.quaternion);
    return out.setFromRotationMatrix(lookMatrix.lookAt(position, target, up));
  };
  const curveFor = points => {
    if (points.length === 2) return new THREE.LineCurve3(points[0], points[1]);
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal'); curve.arcLengthDivisions = 400; return curve;
  };
  const targetCurveFor = points => points.length === 2 ? new THREE.LineCurve3(points[0], points[1]) : new THREE.CatmullRomCurve3(points, false, 'centripetal');

  /* Options added in R3 (all default to the previous behaviour, so V9 and ?cam=fast are untouched):
     curve       a THREE.Curve used instead of the spline through `via` (e.g. OrbitCurve)
     quintic     redirects use the quintic Hermite (no acceleration step at the landing) with its own monotonic limit
     rotEase     easing of the ROTATION (and of the FOV when `fovWithRotation`), independent of the position easing: lower peak angular rate
     level       roll-free orientation: yaw and pitch are interpolated (shortest yaw) instead of slerping the quaternion, which tilts the horizon on large swings
     stallGuard  ms: the flight clock advances by at most this much per frame and starts on the FIRST drawn frame, so a long frame (shader compile, LOD swap)
                 delays the move instead of skipping part of it. 0 = wall clock (old behaviour). */
  function fly({ position, target, aim = target, fov, duration, via = [], targetVia = [], easing = null, lead = 0.08, frame = 0, subject = null, minDuration = 0.9, carry = 1, onUpdate, onDone,
    curve: customCurve = null, quintic = false, rotEase = null, level = false, stallGuard = 0, fovWithRotation = false }) {
    const start = { position: camera.position.clone(), target: controls.target.clone(), fov: camera.fov, quaternion: camera.quaternion.clone() };
    if (duration <= 0) {
      camera.position.copy(position); controls.target.copy(target);
      camera.fov = fov ?? camera.fov; camera.updateProjectionMatrix(); camera.lookAt(aim);
      tween = null; velocity.set(0, 0, 0); onUpdate?.(1); onDone?.(); return;
    }
    const points = [start.position, ...via.map(p => p.clone()), position.clone()];
    // Velocity continuity: when replacing a flight in progress, leave along the current direction of travel at the current speed.
    const speed = velocity.length(), carried = tween && speed > 0.5, maxSlope = quintic ? MAX_TAKEOFF_SLOPE5 : MAX_TAKEOFF_SLOPE;
    let m0 = 0;
    if (carried && !customCurve) {
      const chord = start.position.distanceTo(position);
      if (carry > 0) points.splice(1, 0, start.position.clone().addScaledVector(velocity, Math.min(0.4, 0.25 * chord / speed) * carry));   // carry: 1 = V9; the ?cam=fast flights use less so a quick redirect does not overshoot
    }
    // a custom curve (arc) is only valid from the pose it was built for: after a redirect the flight falls back to the spline through the current pose
    const curve = customCurve && !carried ? customCurve : curveFor(points), length = Math.max(curve.getLength(), 1e-3);
    let t0 = clock();
    if (carried) {
      // Slope at take-off (path fraction per flight) = speed · duration / length, along the curve tangent.
      // If the camera is faster than a monotonic profile allows, shorten the flight instead of braking abruptly.
      const along = Math.max(0, velocity.dot(curve.getTangentAt(0)));
      if (along * duration / length > maxSlope) duration = Math.max(minDuration, Math.min(duration, maxSlope * length / along));   // minDuration: 0.9 s (V9 flights are all longer); the ?cam=fast flights pass a shorter floor
      m0 = Math.min(maxSlope, along * duration / length);
      t0 = lastTime ?? t0;                         // the camera was at the start point at the last frame: no stalled frame
    }
    // Angular continuity: the orientation has its own take-off slope, matched to the current rotation rate.
    const endQuat = lookQuat(position, aim, new THREE.Quaternion()), theta = start.quaternion.angleTo(endQuat);
    const m0q = tween && angSpeed > 0.02 && theta > 1e-3 ? Math.min(maxSlope, angSpeed * duration / theta) : 0;
    let angles = null;
    if (level) {
      const f0 = new THREE.Vector3(0, 0, -1).applyQuaternion(start.quaternion), f1 = aim.clone().sub(position).normalize();
      const a0 = yawPitchOf(f0), a1 = yawPitchOf(f1);
      angles = { yaw0: a0.yaw, pitch0: a0.pitch, dyaw: angleDelta(a0.yaw, a1.yaw), dpitch: a1.pitch - a0.pitch };
    }
    tween = {
      t0, duration: duration * 1000, m0q, lead, onUpdate, onDone, easing, m0, quintic, rotEase, angles, fovWithRotation, guard: stallGuard, elapsed: 0, last: null, anchor: carried ? lastTime : null,
      curve, targetCurve: targetCurveFor([start.target, ...targetVia.map(p => p.clone()), target.clone()]),
      from: start, to: { position: position.clone(), target: target.clone(), fov: fov ?? start.fov },
      endQuat, frame, subject: subject ? subject.clone() : null, length, raw: 0,
    };
  }

  const hermite = (t, tw) => tw.quintic ? speedProfile5(t, tw.m0) : speedProfile(t, tw.m0);
  const profile = (t, tw) => tw.easing && tw.m0 === 0 ? tw.easing(t) : hermite(t, tw);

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
    let raw;
    if (tween.guard > 0) {            // stall guard: the clock starts on the first drawn frame and a frame can advance it by `guard` ms at most
      const previous = tween.last ?? tween.anchor ?? now;
      tween.elapsed += Math.min(Math.max(0, now - previous), tween.guard); tween.last = now;
      raw = Math.max(0, Math.min(1, tween.elapsed / tween.duration));
    } else raw = Math.max(0, Math.min(1, (now - tween.t0) / tween.duration));
    tween.raw = raw;
    const s = Math.min(1, Math.max(0, profile(raw, tween)));
    const sLead = Math.min(1, Math.max(0, profile(Math.min(1, raw * (1 + tween.lead)), tween)));
    tween.curve.getPointAt(s, camera.position);
    tween.targetCurve.getPointAt(sLead, controls.target);
    // Orientation: geodesic (quaternion) interpolation from the take-off orientation to the destination orientation,
    // paced by the same speed profile as the position. The angular rate is bounded by the total angle, never by how
    // close the look-at point happens to be to the camera; a pull towards the look-at point keeps the subject framed.
    const own = tween.rotEase && !tween.m0q ? tween.rotEase(raw) : null;
    const sq = Math.min(1, Math.max(0, tween.m0q ? (tween.quintic ? speedProfile5(raw, tween.m0q) : speedProfile(raw, tween.m0q)) : own ?? s));
    const fov = THREE.MathUtils.lerp(tween.from.fov, tween.to.fov, tween.fovWithRotation ? sq : s);
    if (Math.abs(fov - camera.fov) > 1e-3) { camera.fov = fov; camera.updateProjectionMatrix(); }
    if (tween.angles) { const g = tween.angles; camera.quaternion.setFromEuler(euler.set(g.pitch0 + g.dpitch * sq, g.yaw0 + g.dyaw * sq, 0, 'YXZ')); }
    else camera.quaternion.slerpQuaternions(tween.from.quaternion, tween.endQuat, sq);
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
