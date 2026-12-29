// NX · Sight lines. Which model meshes block a ray, the BVH that makes those rays cheap, and the measure of what a seat sees.
// The eye never moves: obstructions are measured and reported, never worked around.
import * as THREE from 'three';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree; THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;

/** drawn and opaque RIGHT NOW (the roof x-ray, the hidden truss and the hidden facade must not block a tap on a seat the user can see) */
export function isShown(o) {
  const m = [].concat(o.material)[0]; if (!m || !m.visible || (m.transparent && m.opacity < 0.4)) return false;
  for (let p = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}
/** in the seat view the roof sheet is faded to 3 % and the outer facade is hidden: neither can block what the user sees from the seat */
export const inSeatView = o => !/^(ROOF_V10|V10I_roof|FACADE)/.test(o.name);

/** BVH per mesh (indirect: the render index buffer is never touched). Built in idle slices; `flush()` finishes the queue at once when a ray is needed earlier
 *  (tens of milliseconds, instead of hundreds for brute-force rays over 180k triangles). */
export function createBvhQueue() {
  const queue = [], stats = { meshes: 0, tris: 0, ms: 0, done: false }; let scheduled = false;
  const idle = globalThis.requestIdleCallback ?? (f => setTimeout(f, 16));
  function buildOne() {
    const o = queue.shift(), g = o.geometry; const t0 = performance.now();
    if (!g.boundsTree) { g.computeBoundsTree({ indirect: true, maxLeafSize: 16 }); stats.tris += (g.index ? g.index.count : g.attributes.position.count) / 3; stats.meshes++; }
    o.raycast = acceleratedRaycast;                                    // only these meshes: every other object keeps the stock raycast
    stats.ms += performance.now() - t0;
  }
  function step() { const t0 = performance.now(); while (queue.length && performance.now() - t0 < 12) buildOne(); if (queue.length) idle(step); else { scheduled = false; stats.done = true; } }
  return { stats,
    add(list) { for (const o of list) if (o.raycast !== acceleratedRaycast && !queue.includes(o)) queue.push(o); if (queue.length) { stats.done = false; if (!scheduled) { scheduled = true; idle(step); } } },
    flush() { while (queue.length) buildOne(); stats.done = true; } };
}

const EYE_NEAR = /rail|glass|bench|front_wall|apron|goal|aisle|step|sign|SIGN|lamp|projector|NX_SKY/;   // thin or underfoot: never counted as "something in your face"
const MODEL_MASS = /stand_body|mezzanine/;                          // concrete masses of the 3D model: an eye INSIDE one is a modelling mismatch, not a real obstruction
const HALF_X = 52, HALF_Z = 34, GRASS_Y = 0.2;
const WHOLE_PITCH = []; for (const x of [-50, -37.5, -25, -12.5, 0, 12.5, 25, 37.5, 50]) for (const z of [-32, -21, -10.5, 0, 10.5, 21, 32]) WHOLE_PITCH.push([x, GRASS_Y, z]);
const GX = 32, GY = 18;                                             // rays over the frame of the default seat view
const top = by => Object.entries(by).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';

/** meshes: what is drawn in the seat view · eye: seat eye point · pose: default seat view (position, aim, fov) · aspect: viewport w/h
 *  pitch = share of the playing area hidden, the larger of: all of it (look around) and what the default view frames.
 *  cover = share of the frame taken by an obstacle: a scoreboard at any distance, roof steel or the tunnel within 8 m, other structure within 5 m at eye height. */
export function analyzeSeat({ meshes, eye, pose, aspect }) {
  const ray = new THREE.Raycaster(); ray.firstHitOnly = true; const to = new THREE.Vector3(), dir = new THREE.Vector3();
  let blocked = 0, near = false, blocker = '', mass = null; const wholeBy = {};
  for (const [x, y, z] of WHOLE_PITCH) {
    to.set(x, y, z); const d = eye.distanceTo(to); ray.set(eye, dir.copy(to).sub(eye).normalize()); ray.near = 0.05; ray.far = d - 0.05;
    const h = ray.intersectObjects(meshes, false)[0]; if (!h) continue;
    blocked++; blocker ||= h.object.name; wholeBy[h.object.name] = (wholeBy[h.object.name] ?? 0) + 1;
    if (h.distance < 3) { near = true; if (MODEL_MASS.test(h.object.name)) mass ||= h.object; }
  }
  const cam = new THREE.PerspectiveCamera(pose.fov, aspect, 0.1, 400); cam.position.copy(pose.position); cam.lookAt(pose.aim); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  let onPitch = 0, pitchHit = 0, coverHit = 0; const pitchBy = {}, coverBy = {};
  for (let gx = 0; gx < GX; gx++) for (let gy = 0; gy < GY; gy++) {
    dir.set((gx + 0.5) / GX * 2 - 1, (gy + 0.5) / GY * 2 - 1, 0.5).unproject(cam).sub(cam.position).normalize(); ray.set(cam.position, dir); ray.near = 0.05; ray.far = 400;
    const h = ray.intersectObjects(meshes, false)[0];
    const t = dir.y < -1e-4 ? (GRASS_Y - cam.position.y) / dir.y : -1;
    if (t > 0 && Math.abs(cam.position.x + dir.x * t) <= HALF_X && Math.abs(cam.position.z + dir.z * t) <= HALF_Z) { onPitch++; if (h && h.distance < t - 0.05) { pitchHit++; pitchBy[h.object.name] = (pitchBy[h.object.name] ?? 0) + 1; } }
    if (!h) continue; const n = h.object.name;
    if (/V10SB/.test(n) || (h.distance < 8 && /truss|TRUSS|tunnel/.test(n)) || (h.distance < 5 && h.point.y < pose.position.y + 1 && h.point.y > pose.position.y - 0.4 && !EYE_NEAR.test(n))) { coverHit++; coverBy[n] = (coverBy[n] ?? 0) + 1; }
  }
  const whole = blocked / WHOLE_PITCH.length, framed = onPitch >= 20 ? pitchHit / onPitch : 0;
  const inFrame = framed > whole + 0.05;                             // the figure then refers to the part of the pitch the default view frames, and the text says so
  return { blocked, of: WHOLE_PITCH.length, near, blocker, mass, cover: coverHit / (GX * GY), coverBlocker: top(coverBy),
    pitch: Math.max(whole, framed), inFrame, pitchBlocker: framed >= whole ? top(pitchBy) : top(wholeBy) };
}
