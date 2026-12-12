/* R3 camera motion profiles (pure data + pure functions, no three.js, testable in node).
   Selected with ?motion=smooth|cinematic (debug/experiment URL); `?cam=fast` alone keeps the R1/R2 reference flights and nothing keeps V9.

   Design rules, all measurable (docs/v10/r3/CAMERA_MOTION.md):
   - position, orientation and FOV are C1 everywhere and C2 at take-off/landing: no velocity step and no acceleration step at either end (director.js: betaEase / smootherstep);
   - peak speed <= ~2x the mean (the R2 inOutCubic had 3x, with an acceleration reversal in a single frame at mid-flight);
   - asymmetric ease-in-out: the move is under way within the first ~35 % and settles over the last ~60 % (quick to answer, soft to land);
   - orientation is roll-free (yaw + pitch), rotation paced by its own symmetric curve, so the horizon never tilts and a swing never concentrates at one end;
   - the flight clock starts on the first drawn frame and a long frame cannot skip part of the move (stallGuard);
   - roof / facade / context fades are driven by the flight progress and finish before (or with) the landing: no pop, nothing fading in after arrival.
   Durations are in ms and are NOT hard limits: they follow the owner's indicative ranges (exterior->sector 1100-1400, sector->ring 600-800, ring->area 500-700,
   area->seat 1000-1300, seat->seat 300-500, back to the stadium 900-1200). */
import { betaEase, ease } from './director.js';

const scale = (table, k) => Object.fromEntries(Object.entries(table).map(([key, ms]) => [key, Math.round(ms * k / 10) * 10]));

/* [from camera key]_[to camera key]. Keys: explore (Esterno), overview (Settore), focus (Anello), drawer (Area), eye (Anteprima dal posto). */
const SMOOTH_MS = {
  explore_overview: 1150, overview_explore: 1000,
  overview_focus: 650, focus_overview: 650,
  focus_drawer: 550, drawer_focus: 550,                                      // the area step shares the ring camera pose: a real flight only happens when the user had moved the view
  drawer_eye: 1100, focus_eye: 1100, overview_eye: 1150, explore_eye: 1200,
  eye_drawer: 1050, eye_focus: 1050, eye_overview: 1100, eye_explore: 1000,
  explore_focus: 1200, explore_drawer: 1200, focus_explore: 1000, drawer_explore: 1000,
  overview_drawer: 700, drawer_overview: 700,
};
export const MOTION_PROFILES = {
  smooth: {
    name: 'smooth', label: 'Smooth: naturale e rapido',
    ms: SMOOTH_MS, seatMs: 380, seatFarDipMs: 130,
    ease: { kind: 'beta', a: 3, b: 4 },                // peak 2.07x mean at 40 % of the flight; C2 at both ends (acceleration ramps up linearly, no step)
    rotation: { kind: 'smootherstep' },                // symmetric C2 for the swing of the view
    stallGuardMs: 34, frameLong: 0.25, orbit: true, orbitSwell: 0.06,
  },
  cinematic: {
    name: 'cinematic', label: 'Cinematic: più morbido, senza voli inutili',
    ms: scale(SMOOTH_MS, 1.18), seatMs: 460, seatFarDipMs: 160,
    ease: { kind: 'beta', a: 3, b: 3 },                // smootherstep: symmetric, C2, softest start and landing
    rotation: { kind: 'smootherstep' },
    stallGuardMs: 34, frameLong: 0.25, orbit: true, orbitSwell: 0.06,
  },
};
export const motionProfile = name => MOTION_PROFILES[String(name ?? '').toLowerCase()] ?? null;

const easeCache = new Map();
export function easingOf(spec) {
  const key = `${spec.kind}:${spec.a ?? ''}:${spec.b ?? ''}`;
  if (!easeCache.has(key)) easeCache.set(key, spec.kind === 'beta' ? betaEase(spec.a, spec.b) : spec.kind === 'smootherstep' ? ease.smootherstep : ease.inOutCubic);
  return easeCache.get(key);
}

/* Which flights follow an arc about the stadium: the exterior hero view and a stand-facing view are on opposite sides of the stadium (~120-180 degrees of azimuth);
   a straight line between them crosses the bowl a few tens of metres above the terraces and the view tumbles. An arc keeps the whole structure in frame. */
export const usesOrbit = (fromKey, toKey) => (fromKey === 'explore' && toKey !== 'eye' && toKey !== 'explore') || (toKey === 'explore' && fromKey !== 'eye' && fromKey !== 'explore');

/* Roof / facade / context fades during a flight: opacity = from + (to - from) * smootherstep(window of the flight progress). `to` is the opacity the destination camera key wants. */
export const FADE_WINDOWS = {
  leaveExterior: { roof: [0, 0.5], facade: [0, 0.5], ctx: [0, 0.9] },       // the shell dissolves while the camera is still outside / entering
  returnExterior: { roof: [0.4, 0.95], facade: [0.4, 0.95], ctx: [0.1, 0.9] },
  enterSeat: { roof: [0.5, 0.96], facade: [0.5, 0.96], ctx: [0, 0.9] },     // the roof above the seat is back by the time the camera has landed
  leaveSeat: { roof: [0, 0.45], facade: [0, 0.45], ctx: [0, 0.9] },
  inside: { roof: [0, 0.6], facade: [0, 0.6], ctx: [0, 0.9] },
};
export function fadeWindowFor(fromKey, toKey) {
  if (toKey === 'explore') return FADE_WINDOWS.returnExterior;
  if (toKey === 'eye') return FADE_WINDOWS.enterSeat;
  if (fromKey === 'explore') return FADE_WINDOWS.leaveExterior;
  if (fromKey === 'eye') return FADE_WINDOWS.leaveSeat;
  return FADE_WINDOWS.inside;
}
export const fadeAt = (from, to, window, progress) => {
  const t = Math.min(1, Math.max(0, (progress - window[0]) / (window[1] - window[0])));
  return from + (to - from) * ease.smootherstep(t);
};
