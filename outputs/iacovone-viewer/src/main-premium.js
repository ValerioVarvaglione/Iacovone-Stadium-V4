import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { batchStatic, instanceColumns } from './batch-static.js';
import { batchUrban } from './batch-urban.js';
import { createUrbanPolicy } from './urban-filter.js';
import { createSeatRenderer } from './seats.js';
import { createTerraces } from './terraces.js';
import { BRANDING } from './branding.js';
import { buildTunnel, buildCornerFlags } from './stadium-details.js';
import { crownFor, isCrown } from './vegetation.js';
import { createExpandedMetalMaps, applyExpandedMetal, projectFacadeUVs } from './expanded-metal.js';
import { createSign, adoptSign, fitSignPlane } from './signage.js';
import { categoryOf, channelOfCategory } from './visibility-matrix.js';
import { createSky } from './sky.js';
import { createDirector, ease } from './director.js';
import { createSeatIndex } from './seat-map-model.js';
import { createDemoInventoryProvider } from './inventory.js';
import { createSelection } from './selection.js';
import { createBookingUI } from './booking-ui.js';
import './premium.css';

const BASE = import.meta.env.BASE_URL;   // '/' for the local launcher, './' for the static (GitHub Pages) build

/* ───────────────────────── setup ───────────────────────── */
const params = new URLSearchParams(location.search);
const $ = selector => document.querySelector(selector);
const app = $('#app'), viewport = $('#viewport');
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
let reduced = reducedQuery.matches;
reducedQuery.addEventListener('change', event => { reduced = event.matches; });

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;      // keeps club colours saturated; ACES washed them out
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;                // the sun never moves: re-render shadows only when needed
viewport.append(renderer.domElement);

const scene = new THREE.Scene();
const sky = createSky(); scene.add(sky.mesh);
scene.fog = new THREE.FogExp2(0xdbe7f1, 0.00052);
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 2400);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.09; controls.enablePan = false;
controls.rotateSpeed = 0.7; controls.autoRotateSpeed = 0.35;
const director = createDirector({ camera, controls });

/* V6 orientation fix: day lighting turned 180° about the vertical axis (+x = north): the sun now stands in the south-west, as an afternoon sun in Taranto does,
   and lights the Tribuna Ovest façade that carries the sign; the hero camera and the intro flight were turned with it so the composition is unchanged. */
const hemi = new THREE.HemisphereLight(0xdde7f0, 0x9a8f78, 0.6); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 2.8); sun.position.set(-120, 141, -90);
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 130, bottom: -130, near: 20, far: 460 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6; scene.add(sun, sun.target);
const moon = new THREE.DirectionalLight(0x8fb2ff, 0, 0); moon.position.set(90, 140, 60); scene.add(moon);
const fieldLights = [];
const grassMaterials = [];   // lit by the floodlights at night: a soft emissive term keeps the pitch readable
for (const z of [-45, 45]) { const light = new THREE.PointLight(0xe8f0ff, 0, 150, 1); light.position.set(0, 24, z); scene.add(light); fieldLights.push(light); }

/* ───────────────────────── quality / performance ───────────────────────── */
const frameIntervals = [], cpuTimes = [];
let qualityChoice = (params.get('quality') || 'auto').toUpperCase();
let profile = 'MEDIUM', dprMax = 1.5, dpr = 1.5, renderedFrames = 0, lastFrame = null, lastAdapt = 0;
function profileFromChoice() {
  if (['LOW', 'MEDIUM', 'HIGH', 'ULTRA'].includes(qualityChoice)) return qualityChoice;
  return (navigator.deviceMemory ?? 8) <= 4 ? 'LOW' : 'MEDIUM';
}
function applyProfile() {
  profile = profileFromChoice();
  dprMax = Math.min(devicePixelRatio, profile === 'LOW' ? 1 : profile === 'MEDIUM' ? 1.5 : profile === 'HIGH' ? 2 : 2.5);
  const shadowSize = profile === 'ULTRA' ? 4096 : 2048;
  if (sun.shadow.mapSize.x !== shadowSize) { sun.shadow.mapSize.set(shadowSize, shadowSize); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  dpr = dprMax;
  renderer.setPixelRatio(dpr);
  renderer.setSize(viewport.clientWidth, viewport.clientHeight);
  sun.castShadow = profile !== 'LOW';
  shadowDirty = true;
  setSeatLOD(lod, profile, lod === 'SEAT' ? previewSeat : camera.position);
  updateContextVisibility();
  requestRender();
}
let shadowDirty = true, seats = null, terraces = null;
/* The sun never moves, so the shadow frustum can be tightened around the seat being looked at: ~4 cm per texel there
   instead of ~15 cm for the whole stadium. */
const SHADOW_FULL = { half: 150, halfZ: 130 }, sunOffset = new THREE.Vector3(-120, 141, -90);
function setShadowFocus(centre = null, radius = 75) {
  const cam = sun.shadow.camera;
  if (centre) { sun.target.position.copy(centre); cam.left = -radius; cam.right = radius; cam.top = radius; cam.bottom = -radius; sun.position.copy(centre).add(sunOffset); }
  else { sun.target.position.set(0, 0, 0); cam.left = -SHADOW_FULL.half; cam.right = SHADOW_FULL.half; cam.top = SHADOW_FULL.halfZ; cam.bottom = -SHADOW_FULL.halfZ; sun.position.copy(sunOffset); }
  sun.target.updateMatrixWorld(); cam.updateProjectionMatrix(); shadowDirty = true;
}
/* Seats and stepped terraces replace the painted row slabs whenever the seating bowl is looked at closely. */
function setSeatLOD(lodName, profileName, focus = null) {
  if (!seats) return;
  seats.setLOD(lodName, profileName, focus);
  const near = lodName !== 'OVERVIEW' || profileName !== 'LOW';   // MEDIUM/HIGH draw real seats from outside too, so the speckle and the TARANTO mosaic are visible from the hero view
  terraces?.setVisible(near);
  for (const slab of rowTargets) slab.visible = !near;
  shadowDirty = true;
}
const pushLimited = (list, value) => { list.push(value); if (list.length > 180) list.shift(); };
const percentile = (list, p) => { if (!list.length) return null; const xs = [...list].sort((a, b) => a - b); return xs[Math.min(xs.length - 1, Math.floor(xs.length * p))]; };
const mean = xs => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : null);

/* ───────────────────────── time of day ───────────────────────── */
let tod = 0, todTarget = 0;
const envs = { day: sky.bakeEnvironment(renderer, 0), night: sky.bakeEnvironment(renderer, 1) };   // procedural first frame
/* V7: photographic HDRIs (Poly Haven, CC0): sky background + image-based light. Prepared by pbr/prepare_hdri.py (sun rotated to the light's azimuth, solar disc clamped). */
{
  const loader = new RGBELoader(), pmrem = new THREE.PMREMGenerator(renderer);
  Promise.all(['sky_day_1k.hdr', 'sky_night_1k.hdr'].map(file => loader.loadAsync(`${BASE}hdri/${file}`))).then(([day, night]) => {
    for (const texture of [day, night]) { texture.mapping = THREE.EquirectangularReflectionMapping; texture.minFilter = texture.magFilter = THREE.LinearFilter; }
    envs.day = pmrem.fromEquirectangular(day).texture; envs.night = pmrem.fromEquirectangular(night).texture; pmrem.dispose();
    sky.useHDRI(day, night); scene.environment = null; applyTod(); requestRender();
  }).catch(error => console.warn('HDRI not loaded, procedural sky kept', error));
}
const roof = [], facade = [], envelopeBase = [], signs = [];   // facade = cladding skin only (fades); envelopeBase = ground-floor plinth/glazing (always drawn)
const lerp = THREE.MathUtils.lerp, tmpColor = new THREE.Color(), tmpColor2 = new THREE.Color();
function applyTod() {
  sky.apply(tod);
  sky.horizonColor(scene.fog.color);
  scene.fog.density = lerp(0.00052, 0.0007, tod);
  const useNight = tod > 0.5;
  if (scene.environment !== (useNight ? envs.night : envs.day)) scene.environment = useNight ? envs.night : envs.day;
  scene.environmentIntensity = lerp(1.0, 0.55, tod);
  hemi.color.set(0xdde7f0).lerp(tmpColor.set(0x3a5a96), tod);
  hemi.groundColor.set(0x9a8f78).lerp(tmpColor.set(0x1a1c2c), tod);
  hemi.intensity = lerp(0.6, 0.32, tod);
  sun.intensity = lerp(2.8, 0, tod); moon.intensity = lerp(0, 0.7, tod);
  fieldLights.forEach(light => { light.intensity = lerp(0, 520, tod); });
  renderer.toneMappingExposure = lerp(1.0, 1.15, tod);
  for (const object of roof) {
    const material = object.material;
    material.color.copy(object.userData.dayColor).multiplyScalar(lerp(1, object.name.includes('perimeter_skin') ? 0.16 : 0.5, tod));
    material.metalness = lerp(object.userData.dayMetalness ?? (object.name.includes('V51') ? 0.38 : 0.55), 0.2, tod);
  }
  for (const object of [...facade, ...envelopeBase]) {
    const material = object.material;
    if (object.name.includes('V51')) {
      material.metalness = lerp(0.9, 0.55, tod);
      material.emissive.set(0x000000).lerp(tmpColor.set(0x8da4b8), tod); material.emissiveIntensity = lerp(0, 0.3, tod);
    } else {
      const continuous = object.name.includes('continuous');
      material.metalness = lerp(0.65, 0.3, tod);
      material.emissive.set(0x16232c).lerp(tmpColor.set(continuous ? 0x7696c5 : 0x1b395c), tod);
      material.emissiveIntensity = lerp(0.08, continuous ? 0.75 : 0.22, tod);
    }
  }
  for (const material of grassMaterials) { material.emissive.copy(material.color); material.emissiveIntensity = lerp(0, 0.34, tod); }
  for (const sign of signs) sign.setNight(tod);
  updateContextTint();
  shadowDirty = true;
}

/* ───────────────────────── scene state ───────────────────────── */
let stadium = null, loaded = false, rowTargets = [], urbanMeshes = [], ctxMaterials = [], collision = [];
let step = 'explore', sectorFocus = null, lod = 'OVERVIEW';
let roofOpacity = 1, facadeOpacity = 1, ctxDim = 0, ctxDimTarget = 0;
let frameQueued = false, autoRotateUntil = 0, introDone = false, travel = null;
const started = performance.now();
let loadedAt = null;

const SECTORS = {
  west: { label: 'Tribuna Ovest', n: [0, 0, -1], anchor: [0, 13, -53] },
  east: { label: 'Tribuna Est', n: [0, 0, 1], anchor: [0, 13, 53] },
  north: { label: 'Curva Nord', n: [1, 0, 0], anchor: [71, 13, 0] },
  south: { label: 'Curva Sud', n: [-1, 0, 0], anchor: [-71, 13, 0] },
};

/* ───────────────────────── camera shots ───────────────────────── */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/* Distance at which a subject of radius r fits the narrower view axis. */
const fitDistance = (r, fov) => {
  const tan = Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  return r / (tan * Math.min(camera.aspect, 1.7));
};
/* Slide the subject sideways (fraction of the view width at the target) to leave room for UI. Positive = subject moves right. */
function compose(shot, amount = 0.09) {
  if (innerWidth < 761 || camera.aspect < 1.3) return shot;
  const forward = shot.target.clone().sub(shot.position), distance = forward.length();
  const right = forward.normalize().cross(V(0, 1, 0)).normalize();
  const shift = amount * 2 * distance * Math.tan(THREE.MathUtils.degToRad(shot.fov) / 2) * camera.aspect;
  shot.position.addScaledVector(right, -shift); shot.target.addScaledVector(right, -shift);
  return shot;
}
const portrait = () => camera.aspect < 0.8;
function heroShot() {
  // The sign (west façade, -z, Tribuna Ovest side) must read from the very first frame: the camera sits closer to the façade axis than before,
  // and on phones it comes in tighter so the lettering is about half the screen width.
  const fov = portrait() ? 50 : 36, target = V(0, 9, 0), dir = (portrait() ? V(-78, 50, -190) : V(-118, 55, -190)).normalize();
  const distance = Math.min(Math.max(fitDistance(portrait() ? 86 : 122, fov), portrait() ? 150 : 205), 560);
  return compose({ position: target.clone().addScaledVector(dir, distance), target, fov });
}
function overviewShot() {
  const fov = portrait() ? 50 : 40, dir = V(0, 1.0, 0.64).normalize(), target = V(0, 2, 0);   // V6: ~57° elevation (was 35°) so every stand reads from above, not as a foreshortened strip
  const distance = Math.min(Math.max(fitDistance(portrait() ? 116 : 112, fov), 250), 600);
  return compose({ position: target.clone().addScaledVector(dir, distance), target, fov });
}
/* Fraction of the viewport covered by the seat-map drawer (desktop only). */
const drawerFraction = () => (innerWidth < 761 ? 0 : Math.min(580, innerWidth * (innerWidth < 1101 ? 0.54 : 0.46)) / innerWidth);
function focusShot(sector, { drawer = false } = {}) {
  const info = SECTORS[sector], n = V(...info.n), perp = V(n.z, 0, -n.x);
  const centre = n.clone().multiplyScalar(sector === 'north' || sector === 'south' ? 68 : 52).setY(7);
  const f = Math.max(1, 1.1 / camera.aspect);
  const position = centre.clone().addScaledVector(n, -104 * f).addScaledVector(perp, 22).setY(92 * f);   // V6: raised (66→92 m) to look down onto the whole stand
  const shot = { position, target: centre.clone().addScaledVector(n, 8).setY(5), fov: 40 };
  // Panel bottom-left → subject slightly right; seat-map drawer on the right → subject to the left.
  return compose(shot, drawer ? -(0.5 - (1 - drawerFraction()) / 2) * 0.82 : 0.06);
}
/* Seated eye position: ~1.18 m above the tread, looking along the row normal blended with the pitch centre. */
function eyeShot(seat) {
  const floor = seat.floorY ?? seat.y - 0.12;
  const position = V(seat.x, floor + 1.18, seat.z);
  const facing = V(-Math.sin(seat.yaw ?? Math.atan2(seat.x, seat.z)), 0, -Math.cos(seat.yaw ?? Math.atan2(seat.x, seat.z)));
  const aim = V(0, 1.2, 0).multiplyScalar(0.7).addScaledVector(position.clone().addScaledVector(facing, 45).setY(1.2), 0.3);
  const towards = aim.sub(position).normalize();
  // target: the 0.3 m orbit pivot used by the seat-view controls; aim: far point on the same ray, used by the director
  return { position, target: position.clone().addScaledVector(towards, 0.3), aim: position.clone().addScaledVector(towards, 40), fov: portrait() ? 82 : 64, seat };
}
function seatApproach(seat) {                 // waypoint over the pitch side of the seat, never behind the stand
  const radial = V(seat.x, 0, seat.z).normalize();
  return V(seat.x, (seat.floorY ?? seat.y) + 11, seat.z).addScaledVector(radial, -15);
}

/* Camera keys: where the camera is, independent of what the UI shows. */
const camKeyOf = (stepName, view, sector) => stepName === 'explore' ? 'explore'
  : stepName === 'sector' ? (sector ? 'focus' : 'overview') : (view === 'preview' ? 'eye' : 'drawer');
const camKey = () => camKeyOf(step, seatsView, sectorFocus);

/* Build the flight between two camera keys. Shared by go() and the path probe. */
function plan(fromKey, toKey, ctx = {}) {
  const start = camera.position.clone();
  let shot, via = [], duration = 2.2, easing = ease.inOutCubic;
  const mid = (lift, k = 0.5) => start.clone().lerp(shot.position, k).add(V(0, lift, 0));
  if (toKey === 'explore') {
    shot = heroShot();
    if (fromKey === 'eye') {
      const b = seatApproach(ctx.seat);
      via = [b, V(b.x * 0.35, 120, b.z * 0.35), shot.position.clone().lerp(V(0, 120, 0), 0.25)]; duration = 3.6;
    } else { via = [mid(28)]; duration = 2.6; }
  } else if (toKey === 'overview') {
    shot = overviewShot();
    if (fromKey === 'eye') { const b = seatApproach(ctx.seat); via = [b, shot.position.clone().lerp(b, 0.35).add(V(0, 30, 0))]; duration = 2.8; }
    else via = [mid(fromKey === 'explore' ? 26 : 12)], duration = fromKey === 'explore' ? 2.4 : 1.8;
  } else if (toKey === 'focus' || toKey === 'drawer') {
    shot = focusShot(ctx.sector, { drawer: toKey === 'drawer' });
    if (fromKey === 'eye') { const b = seatApproach(ctx.seat); via = [b, shot.position.clone().lerp(b, 0.35).add(V(0, 30, 0))]; duration = 2.8; }
    else if (fromKey === 'focus' || fromKey === 'drawer') { via = []; duration = 1.0; }
    else via = [mid(fromKey === 'explore' ? 26 : 12)], duration = fromKey === 'explore' ? 2.4 : 1.9;
  } else {                                                                     // 'eye'
    shot = eyeShot(ctx.seat);
    const b = seatApproach(ctx.seat);
    via = [start.clone().lerp(b, 0.55).add(V(0, Math.max(0, 70 - start.y * 0.2), 0)), b]; duration = 3.0; easing = ease.inOutQuart;
  }
  return { fromKey, toKey, shot, via, duration, easing };
}

/* The bottom sheet / drawer hides part of the canvas on phones: shift the image so the subject
   stays centred in the free area. */
const panelEl = $('#panel'), drawerEl = $('#drawer'), previewEl = $('#preview-bar');
function activeSheet() { return !drawerEl.hidden ? drawerEl : !previewEl.hidden ? previewEl : panelEl; }
function updateViewOffset() {
  const w = viewport.clientWidth, h = viewport.clientHeight;
  if (camera.aspect >= 0.9 || innerWidth > 760) { if (camera.view?.enabled) camera.clearViewOffset(); return; }
  const top = !drawerEl.hidden ? 80 : 70, bottom = h - activeSheet().getBoundingClientRect().top + 8;
  const free = Math.max(120, h - top - bottom), centre = top + free / 2;
  camera.setViewOffset(w, h, 0, Math.round(h / 2 - centre), w, h);
}

/* ───────────────────────── step machine ─────────────────────────
   step: explore → sector (3D choice) → seats (map · summary · preview)
   The seat selection never moves the camera; only the four meaningful transitions do:
   exterior → sector, sector → seat preview, preview → selection, anything → exterior. */
const lodOfKey = { explore: 'OVERVIEW', overview: 'SECTOR', focus: 'SECTOR', drawer: 'SECTOR', eye: 'SEAT' };
let seatsView = 'map', previewSeat = null, booking = null, selection = null, seatIndex = null;
function go(next, opts = {}) {
  if (!loaded) return;
  if (next === 'seat') { next = 'seats'; opts = { view: 'preview', ...opts }; }          // legacy alias used by tests
  if (next === 'seats' && !(opts.sector ?? opts.seat?.sector ?? sectorFocus)) next = 'sector';
  const fromKey = camKey(), fromSeat = previewSeat;
  let view = 'map';
  if (next === 'explore') sectorFocus = null;
  else if (next === 'sector') sectorFocus = opts.sector ?? null;
  else { sectorFocus = opts.sector ?? opts.seat?.sector ?? sectorFocus; view = opts.view ?? 'map'; if (view === 'preview') previewSeat = opts.seat ?? previewSeat ?? seats.representative(sectorFocus); }
  const toKey = camKeyOf(next, view, sectorFocus);
  if (fromKey === toKey && fromKey !== 'eye' && !opts.force) { applyStepUI(next, view, opts); return; }
  const flight = plan(fromKey, toKey, { sector: sectorFocus, seat: toKey === 'eye' ? previewSeat : (fromSeat ?? previewSeat) });
  const previous = step;
  step = next; seatsView = view; app.dataset.step = next;
  introSkip();
  travel = { from: fromKey, to: toKey };
  controls.enabled = false; controls.autoRotate = false; autoRotateUntil = 0;
  hideHint();
  if (fromKey === 'eye') setShadowFocus(null);
  if (toKey !== 'explore') { lod = lodOfKey[toKey]; setSeatLOD(lod, profile, toKey === 'eye' ? previewSeat : flight.shot.position); }
  updateContextVisibility();
  ctxDimTarget = toKey === 'explore' ? 0 : toKey === 'eye' ? 0.3 : 0.5;
  applyStepUI(next, view, opts, previous);
  const duration = opts.instant || reduced ? 0 : flight.duration;
  // The director owns the camera during a flight, and an instant change must not be clamped by the previous step's limits.
  if (duration === 0) applyConstraints(toKey); else releaseConstraints();
  director.fly({
    position: flight.shot.position, target: flight.shot.target, aim: flight.shot.aim, subject: V(0, 3, 0), frame: 0.7, fov: flight.shot.fov, via: flight.via, duration, easing: flight.easing,
    onDone() {
      travel = null;
      if (toKey === 'explore') { lod = 'OVERVIEW'; setSeatLOD(lod, profile); updateContextVisibility(); autoRotateUntil = reduced ? 0 : performance.now() + 7000; }
      applyConstraints(toKey);
      if (toKey === 'eye') setShadowFocus(V(previewSeat.x, previewSeat.floorY ?? previewSeat.y, previewSeat.z));
      controls.enabled = true; shadowDirty = true; requestRender();
    },
  });
  if (duration === 0) snapFades();
  requestRender();
}
/* Preview → another selected seat: a quick dip to black instead of a flight between neighbouring seats. */
function switchPreviewSeat(seat) {
  if (!seat || seat === previewSeat || director.active) return;
  previewSeat = seat; renderPreviewBar();
  if (reduced) { applyEye(); return; }
  fadeCut.classList.add('on');
  setTimeout(() => { applyEye(); fadeCut.classList.remove('on'); }, 190);
}
function applyEye() {
  const shot = eyeShot(previewSeat);
  setSeatLOD('SEAT', profile, previewSeat);
  setShadowFocus(V(previewSeat.x, previewSeat.floorY ?? previewSeat.y, previewSeat.z));
  director.cancel(); releaseConstraints();
  camera.position.copy(shot.position); controls.target.copy(shot.target); camera.fov = shot.fov; camera.updateProjectionMatrix();
  applyConstraints('eye'); controls.update(); shadowDirty = true; requestRender();
}
function releaseConstraints() {
  Object.assign(controls, { enableZoom: false, minDistance: 0, maxDistance: Infinity, minPolarAngle: 0, maxPolarAngle: Math.PI });
}
function applyConstraints(key) {
  if (key === 'eye') {
    Object.assign(controls, { enableZoom: false, minDistance: 0.05, maxDistance: 1, minPolarAngle: 0.15, maxPolarAngle: Math.PI * 0.86, rotateSpeed: 0.45 });
  } else if (key === 'overview' || key === 'focus' || key === 'drawer') {
    Object.assign(controls, { enableZoom: true, minDistance: 30, maxDistance: 430, minPolarAngle: 0, maxPolarAngle: Math.PI * 0.47, rotateSpeed: 0.6 });
  } else {
    Object.assign(controls, { enableZoom: true, minDistance: 50, maxDistance: 560, minPolarAngle: 0, maxPolarAngle: Math.PI * 0.48, rotateSpeed: 0.7 });
  }
  camera.near = key === 'eye' ? 0.08 : 0.5; camera.updateProjectionMatrix();
}

/* ───────────────────────── fades (roof / facade / context) ───────────────────────── */
function fadeTargets() {
  const key = camKey(), progress = director.progress, moving = travel !== null;
  let roofTarget = 1, facadeTarget = 1;
  if (key === 'overview' || key === 'focus' || key === 'drawer') { roofTarget = 0; facadeTarget = 0; }
  else if (moving && key === 'eye') { roofTarget = progress < 0.78 ? 0 : 1; if (travel.from !== 'eye') facadeTarget = 0; }
  else if (moving && key === 'explore' && travel.from !== 'explore') roofTarget = progress < 0.68 ? 0 : 1;
  return { roofTarget, facadeTarget };
}
function setOpacity(objects, value) {
  let toggled = false;
  for (const object of objects) {
    const visible = value > 0.025;
    if (object.visible !== visible) toggled = true;
    object.visible = visible;
    const material = object.material;
    material.opacity = value; material.transparent = value < 0.995; material.depthWrite = value > 0.7;
  }
  if (toggled) shadowDirty = true;
}
function snapFades() {
  const { roofTarget, facadeTarget } = fadeTargets();
  roofOpacity = roofTarget; facadeOpacity = facadeTarget; ctxDim = ctxDimTarget;
  setOpacity(roof, roofOpacity); setOpacity(facade, facadeOpacity); for (const sign of signs) sign.setOpacity(facadeOpacity); updateContextTint();
}
function updateContextVisibility() {
  for (const object of urbanMeshes) {
    const far = object.name.includes('BATCH_FAR'), medium = object.name.includes('BATCH_MEDIUM');
    object.visible = !(profile === 'LOW' && far) && !(camKey() === 'eye' && (far || medium));
  }
}
const hazeColor = new THREE.Color();
function updateContextTint() {
  if (!ctxMaterials.length) return;
  sky.horizonColor(hazeColor);
  for (const entry of ctxMaterials) entry.material.color.copy(entry.base).lerp(hazeColor, ctxDim * 0.7);
}

/* ───────────────────────── UI ───────────────────────── */
const COPY = {
  explore: ['Vista esterna', 'Stadio Iacovone', 'Gira attorno allo stadio e avvicinati per scoprirne la forma.'],
  sector: ['Passo 2 · Scegli il settore', 'Dove vuoi sederti?', 'Tocca una tribuna sul modello o scegli dall’elenco.'],
  focus: ['Passo 2 · Settore', '', 'Apri la mappa per vedere i posti liberi del settore.'],
};
const ui = {
  body: $('#panel-body'), eyebrow: $('#p-eyebrow'), title: $('#p-title'), copy: $('#p-copy'),
  explore: $('#a-explore'), sector: $('#a-sector'), focus: $('#a-focus'), markers: $('#markers'), hint: $('#hint'),
  previewId: $('#preview-id'), previewMeta: $('#preview-meta'), previewChips: $('#preview-chips'),
};
const fadeCut = document.createElement('div'); fadeCut.className = 'fade-cut'; app.insertBefore(fadeCut, $('.atmosphere'));
function viewKey() { return step === 'seats' ? (seatsView === 'preview' ? 'preview' : 'seats') : step === 'sector' && sectorFocus ? 'focus' : step; }
function applyStepUI(next, view, opts = {}, previous) {
  const key = viewKey();
  if (key === 'seats' && (booking.sector !== sectorFocus || booking.view === 'done' && previous !== 'seats' || drawerEl.hidden)) booking.open(sectorFocus, view === 'map' ? (opts.bookingView ?? 'map') : 'map');
  else if (key === 'seats' && opts.bookingView) booking.setView(opts.bookingView);
  if (key !== 'seats') booking.close();
  previewEl.hidden = key !== 'preview';
  if (key === 'preview') renderPreviewBar();
  renderUI(previous);
}
function renderPreviewBar() {
  ui.previewId.textContent = previewSeat.id;
  ui.previewMeta.textContent = `${SECTORS[previewSeat.sector].label} · ${previewSeat.tier === 'L' ? 'Anello inferiore' : 'Anello superiore'} · fila ${previewSeat.row + 1}`;
  const ids = selection.ids(); if (!ids.includes(previewSeat.id)) ids.unshift(previewSeat.id);
  ui.previewChips.replaceChildren(...ids.map(id => {
    const chip = document.createElement('button'); chip.type = 'button'; chip.className = 'chip-seat'; chip.dataset.previewSeat = id; chip.textContent = id;
    chip.setAttribute('aria-label', `Visuale da ${id}`); if (id === previewSeat.id) chip.setAttribute('aria-pressed', 'true'); return chip;
  }));
  ui.previewChips.hidden = ids.length < 2;
}
function renderUI(previous) {
  const key = viewKey(), copyKey = key === 'seats' || key === 'preview' ? null : key;
  if (copyKey) {
    const [eyebrow, title, copy] = COPY[copyKey];
    if (!reduced) { ui.body.style.animation = 'none'; void ui.body.offsetWidth; ui.body.style.animation = ''; }
    ui.eyebrow.textContent = eyebrow;
    ui.title.textContent = copyKey === 'focus' ? SECTORS[sectorFocus].label : title;
    ui.copy.textContent = copy;
    ui.explore.hidden = copyKey !== 'explore'; ui.sector.hidden = copyKey !== 'sector'; ui.focus.hidden = copyKey !== 'focus';
  }
  document.querySelectorAll('[data-step-btn]').forEach(button => {
    if (button.dataset.stepBtn === step) button.setAttribute('aria-current', 'step'); else button.removeAttribute('aria-current');
  });
  document.querySelectorAll('.chip[data-sector]').forEach(chip => chip.setAttribute('aria-pressed', String(chip.dataset.sector === sectorFocus)));
  document.querySelectorAll('.marker').forEach(marker => marker.setAttribute('aria-pressed', String(marker.dataset.sector === sectorFocus)));
  app.dataset.view = key;
  ui.markers.classList.toggle('on', key === 'sector');
  updateViewOffset();
}
function hideHint() { ui.hint.classList.add('gone'); }

const markerEls = [...document.querySelectorAll('.marker')];
const markerPoint = new THREE.Vector3();
function projectMarkers() {
  if (!ui.markers.classList.contains('on')) return;
  const w = viewport.clientWidth, h = viewport.clientHeight;
  for (const el of markerEls) {
    markerPoint.set(...SECTORS[el.dataset.sector].anchor).project(camera);
    const visible = markerPoint.z < 1 && Math.abs(markerPoint.x) < 1.08 && Math.abs(markerPoint.y) < 1.08;
    el.style.visibility = visible ? 'visible' : 'hidden';
    el.style.transform = `translate(${((markerPoint.x + 1) / 2 * w).toFixed(1)}px, ${((1 - markerPoint.y) / 2 * h).toFixed(1)}px) translate(-50%, -50%)`;
  }
}

/* ───────────────────────── interaction ───────────────────────── */
document.querySelectorAll('[data-step-btn]').forEach(button => button.addEventListener('click', () => {
  const target = button.dataset.stepBtn;
  if (target === 'seats') { if (sectorFocus) go('seats', { sector: sectorFocus }); else { go('sector'); booking.say('Scegli prima un settore.'); } }
  else if (target === 'sector') go('sector'); else go('explore');
}));
$('#go-sector').addEventListener('click', () => go('sector'));
$('#go-seat').addEventListener('click', () => go('seats', { sector: sectorFocus }));
$('#back-sectors').addEventListener('click', () => go('sector'));
document.querySelectorAll('[data-sector]').forEach(el => el.addEventListener('click', () => go('sector', { sector: el.dataset.sector })));
$('#preview-back').addEventListener('click', () => go('seats', { sector: sectorFocus, view: 'map' }));
previewEl.addEventListener('click', event => { const chip = event.target.closest('[data-preview-seat]'); if (chip) switchPreviewSeat(seatIndex.byId.get(chip.dataset.previewSeat)); });
$('#tod').addEventListener('click', event => {
  todTarget = todTarget ? 0 : 1;
  app.dataset.tod = todTarget ? 'night' : 'day';
  event.currentTarget.setAttribute('aria-pressed', String(!!todTarget));
  event.currentTarget.setAttribute('aria-label', todTarget ? 'Passa alla vista diurna' : 'Passa alla vista notturna');
  requestRender();
});
const creditsBtn = $('#credits-btn'), creditsPop = $('#credits-pop');
creditsBtn.addEventListener('click', () => { creditsPop.hidden = !creditsPop.hidden; creditsBtn.setAttribute('aria-expanded', String(!creditsPop.hidden)); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    if (!creditsPop.hidden) { creditsPop.hidden = true; creditsBtn.setAttribute('aria-expanded', 'false'); return; }
    if (step === 'seats') { if (seatsView === 'preview') go('seats', { sector: sectorFocus, view: 'map' }); else if (booking.view !== 'map') booking.setView('map'); else go('sector', { sector: sectorFocus }); }
    else if (step === 'sector') go(sectorFocus ? 'sector' : 'explore');
  } else if (event.key.toLowerCase() === 'd' && !event.metaKey && !event.ctrlKey && !/input|textarea/i.test(event.target.tagName) && event.target.closest?.('.drawer') == null) { debugPanel.hidden = !debugPanel.hidden; }
});
controls.addEventListener('start', () => { autoRotateUntil = 0; hideHint(); });
controls.addEventListener('change', requestRender);

const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2(), pointerDown = { x: 0, y: 0 };
renderer.domElement.addEventListener('pointerdown', event => { pointerDown.x = event.clientX; pointerDown.y = event.clientY; });
renderer.domElement.addEventListener('pointerup', event => {
  if (!loaded || director.active || Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y) > 6) return;
  const key = camKey();
  if (key !== 'overview' && key !== 'focus' && key !== 'drawer') return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const seat = seats.seatFromHit(raycaster.intersectObjects(seats.bodies, false)[0]);
  if (seat && key === 'focus') { go('seats', { sector: seat.sector }); booking.focusSeat(seat); return; }
  if (seat && key === 'drawer') { booking.focusSeat(seat); const r = selection.toggle(seat.id); if (!r.ok) booking.say('Questo posto non è disponibile.'); return; }
  if (key === 'drawer') return;
  const rowHit = raycaster.intersectObjects(rowTargets, false)[0];
  if (rowHit) go('sector', { sector: sideFromPoint(rowHit.point) });
});
function sideFromPoint(p) {
  if (Math.abs(p.x) / 95 > Math.abs(p.z) / 73) return p.x > 0 ? 'north' : 'south';
  return p.z > 0 ? 'east' : 'west';
}
addEventListener('resize', () => {
  camera.aspect = viewport.clientWidth / viewport.clientHeight; camera.updateProjectionMatrix();
  renderer.setSize(viewport.clientWidth, viewport.clientHeight); updateViewOffset(); requestRender();
});

/* ───────────────────────── render loop ───────────────────────── */
let lastTime = performance.now();
function requestRender() { if (!frameQueued) { frameQueued = true; requestAnimationFrame(renderFrame); } }
function renderFrame(now) {
  frameQueued = false;
  const t0 = performance.now(), dt = Math.min(0.1, (now - lastTime) / 1000); lastTime = now;
  if (lastFrame !== null && t0 - lastFrame < 200 && !document.hidden) pushLimited(frameIntervals, t0 - lastFrame);
  lastFrame = t0;
  let active = director.update(now);
  const flying = director.active;
  if (Math.abs(tod - todTarget) > 0.002) { tod += Math.sign(todTarget - tod) * Math.min(Math.abs(todTarget - tod), dt / 1.4); applyTod(); active = true; }
  else if (tod !== todTarget) { tod = todTarget; applyTod(); }
  const { roofTarget, facadeTarget } = fadeTargets(), k = 1 - Math.exp(-dt * (reduced ? 60 : 6));
  roofOpacity += (roofTarget - roofOpacity) * k; facadeOpacity += (facadeTarget - facadeOpacity) * k; ctxDim += (ctxDimTarget - ctxDim) * k;
  if (Math.abs(roofOpacity - roofTarget) < 0.004) roofOpacity = roofTarget;
  if (Math.abs(facadeOpacity - facadeTarget) < 0.004) facadeOpacity = facadeTarget;
  if (Math.abs(ctxDim - ctxDimTarget) < 0.004) ctxDim = ctxDimTarget; else updateContextTint();
  if (roofOpacity !== roofTarget || facadeOpacity !== facadeTarget || ctxDim !== ctxDimTarget) active = true;
  setOpacity(roof, roofOpacity); setOpacity(facade, facadeOpacity); for (const sign of signs) sign.setOpacity(facadeOpacity);
  controls.autoRotate = step === 'explore' && !reduced && now < autoRotateUntil && !director.active;
  if (controls.autoRotate) active = true;
  if (!flying) controls.update();            // the director is the only controller while a flight runs
  sky.mesh.position.copy(camera.position);
  projectMarkers();
  if (shadowDirty && sun.castShadow) { renderer.shadowMap.needsUpdate = true; } shadowDirty = false;
  renderer.render(scene, camera);
  renderedFrames++;
  pushLimited(cpuTimes, performance.now() - t0);
  adaptResolution();
  if (introDone === false && loaded) maybeFinishIntro();
  if (debugPanel && !debugPanel.hidden) publishDebug();
  if (active) requestRender();
}
function adaptResolution() {
  if (qualityChoice !== 'AUTO' || renderedFrames - lastAdapt < 90 || director.active === false && frameIntervals.length < 60) return;
  lastAdapt = renderedFrames;
  const p95 = percentile(frameIntervals, 0.95);
  if (p95 === null) return;
  if (p95 > 30 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); renderer.setPixelRatio(dpr); }
  else if (p95 < 15 && dpr < dprMax) { dpr = Math.min(dprMax, dpr + 0.25); renderer.setPixelRatio(dpr); }
}

/* ───────────────────────── intro ───────────────────────── */
const intro = $('#intro'), progress = $('#progress');
let introStarted = false;
function introSkip() { if (!introDone) { introDone = true; intro.classList.add('done'); } }
intro.addEventListener('click', () => { if (loaded) { director.cancel(); const hero = heroShot(); camera.position.copy(hero.position); controls.target.copy(hero.target); camera.fov = hero.fov; camera.updateProjectionMatrix(); finishIntro(true); } });
async function maybeFinishIntro() {
  if (introStarted || !loaded || renderedFrames < 3) return;
  introStarted = true;
  try { await document.fonts.ready; } catch { /* fonts optional */ }
  const hero = heroShot();
  const startShot = { position: V(-430, 250, 430), target: V(0, 0, 0), fov: 30 };
  if (params.get('intro') === '0' || reduced) { director.cancel(); camera.position.copy(hero.position); controls.target.copy(hero.target); camera.fov = hero.fov; camera.updateProjectionMatrix(); finishIntro(true); return; }
  camera.position.copy(startShot.position); controls.target.copy(startShot.target); camera.fov = startShot.fov; camera.updateProjectionMatrix();
  intro.classList.add('done'); introDone = true;
  controls.enabled = false;
  director.fly({ position: hero.position, target: hero.target, fov: hero.fov, duration: 5.2, easing: ease.inOutCubic, lead: 0.12,
    via: [V(-330, 160, 170), V(-250, 105, -70)], onDone() { finishIntro(false); } });
  requestRender();
}
function finishIntro(skipped) {
  introDone = true; introStarted = true; intro.classList.add('done');
  controls.enabled = true; applyConstraints('explore');
  autoRotateUntil = reduced ? 0 : performance.now() + 7000;
  setTimeout(hideHint, 9000);
  requestRender();
}

/* ───────────────────────── model ───────────────────────── */
function grassTexture() {
  let seed = 7; const rand = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512;
  const g = canvas.getContext('2d');
  g.fillStyle = '#7dbb45'; g.fillRect(0, 0, 512, 512);          // lighter yellow-green, as in the Studio 100 interior photo
  for (let i = 0; i < 16000; i++) {
    const x = rand() * 512, y = rand() * 512, len = 2 + rand() * 7;
    g.fillStyle = `rgba(${52 + rand() * 60 | 0},${128 + rand() * 70 | 0},${26 + rand() * 40 | 0},${0.18 + rand() * 0.3})`;
    g.fillRect(x, y, 1.1, len);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return texture;
}
const maxAniso = () => Math.min(8, renderer.capabilities.getMaxAnisotropy());

let expandedMaps = null;
function onModel(gltf) {
  loadedAt = performance.now(); stadium = gltf.scene; scene.add(stadium);
  const grass = grassTexture(), seen = new Set(), textures = new Set();
  stadium.traverse(object => {
    if (object.isLight) { object.visible = false; return; }
    if (!object.isMesh) return;
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (seen.has(material)) continue;
      seen.add(material);
      for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) if (material[key]) textures.add(material[key]);
      if (material.name === 'V7_pitch') {      // V7: baked atlas (stripes, wear, FIFA markings) + baked AO from Blender; the blade detail is added here, near the camera only
        material.color.set(0xffffff); material.roughness = 1; if (material.map) material.emissiveMap = material.map;
        patchPitch(material); grassMaterials.push(material); material.needsUpdate = true;
      }
      if (material.name === 'M_Grass.004' || material.name === 'M_GrassStripe.004') {
        material.map = grass; material.color.set(material.name === 'M_Grass.004' ? 0xd2e8bd : 0xf4ffe6);
        material.roughness = 0.92; material.emissiveMap = grass; material.bumpMap = grass; material.bumpScale = 0.9;
        patchGrass(material); grassMaterials.push(material); material.needsUpdate = true;
      }
    }
    const category = categoryOf(object), channel = channelOfCategory(category);
    if (channel === 'roof') {
      object.material = object.material.clone(); object.material.side = THREE.DoubleSide;
      if (object.name === 'ROOF_V51_panels') {          // reference footage: dark slate-grey standing-seam metal, not a sky-blue mirror
        Object.assign(object.material, { roughnessMap: null, metalnessMap: null, roughness: 0.58, envMapIntensity: 0.5 }); object.material.color.set(0x6a7076); object.userData.dayMetalness = 0.35;
      }
      if (object.name === 'ROOF_V51_ribs') object.material.color.set(0x5a6167);   // seam lines were lighter than the panels and read as a CAD wireframe
      if (object.material.metalnessMap) object.userData.dayMetalness = 0.95;   // PBR steel (V6): metalness comes from the ORM map, the factor only attenuates it
      object.userData.dayColor = object.material.color.clone(); roof.push(object); object.castShadow = true;
    }
    if (object.name.startsWith('FACADE_')) {          // only the cladding skin fades; plinth, glazing and reveal are structure of the ground floor and stay (V6 visibility matrix)
      object.material = object.material.clone(); object.material.side = THREE.DoubleSide; (channel === 'skin' ? facade : envelopeBase).push(object); object.castShadow = object.name.includes('V51');
      if (object.name === 'FACADE_V51_panels') { projectFacadeUVs(object.geometry); applyExpandedMetal(object.material, expandedMaps ??= createExpandedMetalMaps(renderer)); }
    }
    if (object.name.startsWith('ARCH_') || object.name.startsWith('BASE_V51') || object.name.startsWith('STRUCT_') || object.name.startsWith('FOUND_')) { object.castShadow = true; object.receiveShadow = true; }
    if (object.name.startsWith('ENV_') || object.name.startsWith('PITCH_') || object.name.includes('_ROW_')) object.receiveShadow = true;
  });
  textures.forEach(texture => { texture.anisotropy = maxAniso(); });
  collision = [];
  stadium.traverse(object => { if (object.isMesh && (object.name.startsWith('ARCH_') || object.name.includes('_ROW_'))) collision.push(object); });

  const batch = batchStatic(stadium, scene);
  rowTargets = batch.rowTargets;
  batch.batched.forEach(mesh => { if (mesh.name.includes('mowing')) mesh.receiveShadow = true; });
  instanceColumns(stadium, scene);
  const replacedSigns = removeLegacySigns();
  const urbanPolicy = createUrbanPolicy(stadium);
  let leafMaterial = null;
  stadium.traverse(object => { if (object.isMesh && isCrown(object)) { leafMaterial ??= Object.assign(object.material.clone(), { vertexColors: true, metalness: 0, roughness: 0.88, map: null, normalMap: null, roughnessMap: null, metalnessMap: null, aoMap: null }); leafMaterial.color.set(0xffffff); object.material = leafMaterial; } });
  const urban = batchUrban(stadium, scene, { decide: urbanPolicy.decide, replace: object => (isCrown(object) ? crownFor(object) : null) });
  window.__urban = { report: urbanPolicy.report, dropped: urban.dropped.length };
  urbanMeshes = [...urban.batches, ...urban.remaining];
  const baseColors = new Map();
  for (const object of urbanMeshes) {
    const material = Array.isArray(object.material) ? object.material[0] : object.material;
    if (material && !baseColors.has(material)) baseColors.set(material, material.color.clone());
  }
  ctxMaterials = [...baseColors].map(([material, base]) => ({ material, base }));
  loadSurfaceTextures();
  retextureGround();
  retextureCampoB(grass);
  for (const entry of ctxMaterials) if (['URB_ground', 'URB_walk', 'URB_parking', 'URB_field', 'URB_asphalt'].includes(entry.material.name)) softenDistantDetail(entry.material);
  mountSigns(replacedSigns);
  addStadiumDetails();
  seats = createSeatRenderer(scene);
  terraces = createTerraces(scene);
  collision.push(...terraces.group.children.filter(child => child.name.startsWith('TERRACE_') && !child.name.includes('rails')));
  setSeatLOD(lod, profile);
  seatIndex = createSeatIndex(seats.seats);
  const provider = createDemoInventoryProvider({ seats: seats.seats });
  selection = createSelection({ provider, index: seatIndex });
  booking = createBookingUI({
    root: drawerEl, toast: $('#toast'), index: seatIndex, provider, selection,
    callbacks: {
      backToSectors: () => go('sector', { sector: sectorFocus }),
      preview: seat => go('seats', { sector: seat.sector, view: 'preview', seat }),
      selectionChanged: () => { seats.setSelection(selection.seats()); requestRender(); },
      viewChanged: () => updateViewOffset(),
    },
  });
  window.__booking = { provider, selection, booking };
  updateContextVisibility(); applyTod(); snapFades(); applyConstraints('explore');
  prewarmInteriors();
  const hero = heroShot(); camera.position.copy(hero.position); controls.target.copy(hero.target); camera.fov = hero.fov; camera.updateProjectionMatrix();
  loaded = true; renderUI(); requestRender();
}
/* The GLB carries a thin white concept lettering (URB_brand_*) floating off the façade, mirrored on some sides. It is removed from
   the scene graph (the asset itself is untouched) and replaced by the configurable 3D sign below. */
function removeLegacySigns() {
  const found = [];
  stadium.traverse(object => { if (object.name.startsWith('URB_brand_')) found.push(object); });
  found.forEach(object => object.parent?.remove(object));
  return found.map(object => object.name);
}
/* The export's player tunnel is an empty dark box: hide it and build a portal with a lit corridor instead; add corner flags. */
function addStadiumDetails() {
  // the Blender export now carries the tunnel and the flags: build them here only for older models, never twice
  let shippedTunnel = false, shippedFlags = false;
  stadium.traverse(object => { if (object.name === 'DETAIL_player_tunnel') shippedTunnel = true; if (object.name === 'DETAIL_corner_flags') shippedFlags = true; });
  if (shippedTunnel && shippedFlags) { window.__details = { source: 'blender', tunnel: 'DETAIL_player_tunnel', flags: 'DETAIL_corner_flags' }; return; }
  stadium.traverse(object => { if (object.name === 'ARCH_player_tunnel_void') object.visible = false; });
  const tunnel = buildTunnel(), flags = buildCornerFlags();
  scene.add(tunnel, flags);
  window.__details = { tunnel: tunnel.name, flags: flags.children.length, hidden: ['ARCH_player_tunnel_void'] };
}
const SIDE_FRAMES = { east: { rotY: 0, n: [0, 0, 1] }, west: { rotY: Math.PI, n: [0, 0, -1] }, north: { rotY: Math.PI / 2, n: [1, 0, 0] }, south: { rotY: -Math.PI / 2, n: [-1, 0, 0] } };
/* Mounts the sign on the façade profile measured with rays: the letters sit on a plane fitted to the panels, with the
   clearance needed so no letter pokes into the curved cladding (verified: min gap logged in window.__signage). */
function mountSigns(replaced = []) {
  const config = BRANDING.sign, report = { enabled: config.enabled, replaced, sides: [] };
  window.__signage = report;
  if (!config.enabled) return;
  // the Blender export carries the sign itself (one source of truth); the procedural builder below is only the fallback for older models
  let shipped = null; stadium.traverse(object => { if (object.isMesh && object.name === 'SIGN_IACOVONE_STADIUM') shipped = object; });
  if (shipped) {
    const sign = adoptSign(shipped, config); signs.push(sign);
    report.source = 'blender'; report.sides.push({ side: config.sides[0], width: +sign.width.toFixed(1), source: 'SIGN_IACOVONE_STADIUM' });
    return;
  }
  report.source = 'runtime';
  stadium.updateMatrixWorld(true);
  const targets = []; stadium.traverse(object => { if (object.isMesh && object.name.startsWith('FACADE_')) targets.push(object); });
  const ray = new THREE.Raycaster();
  for (const side of config.sides) {
    const frame = SIDE_FRAMES[side]; if (!frame) continue;
    const n = V(...frame.n), tangent = V(0, 1, 0).cross(n).negate();
    const profile = y => {
      ray.set(n.clone().multiplyScalar(300).addScaledVector(tangent, 3).setY(y), n.clone().negate());
      const hit = ray.intersectObjects(targets, false)[0];
      return hit ? hit.point.dot(n) : null;
    };
    const pose = fitSignPlane(profile, config); if (!pose) { report.sides.push({ side, error: 'façade not found' }); continue; }
    const sign = createSign(config);
    const alpha = pose.alpha, normal = V(0, -Math.sin(alpha), Math.cos(alpha));
    const outer = new THREE.Group(); outer.name = `SIGN_mount_${side}`; outer.rotation.y = frame.rotY;
    sign.group.rotation.x = alpha;
    sign.group.position.set(0, config.bottom, pose.z0).addScaledVector(normal, pose.standoff);
    outer.add(sign.group); scene.add(outer); signs.push(sign);
    report.sides.push({ side, width: +sign.width.toFixed(1), standoff: +pose.standoff.toFixed(2), tiltDeg: +(alpha * 180 / Math.PI).toFixed(1), missing: sign.missing });
  }
}
/* Compile the seat, terrace and rail shaders and fill the instance buffers once, behind the intro, so the first flight
   to a sector does not hitch (it cost a ~330 ms frame when this ran lazily). */
function prewarmInteriors() {
  const eyeSeat = seats.representative('east');
  setSeatLOD('SEAT', profile, eyeSeat);
  try { renderer.compile(scene, camera); } catch (error) { console.warn('shader prewarm skipped', error); }
  // Fading roof / façade / sign switch their materials to the transparent variant of the program: compile those now too.
  const fading = [...roof, ...facade].map(object => object.material).concat(signs.map(sign => sign.material));
  const saved = fading.map(material => [material.transparent, material.opacity, material.depthWrite]);
  fading.forEach(material => { material.transparent = true; material.opacity = 0.5; material.depthWrite = false; });
  try { renderer.compile(scene, camera); } catch (error) { console.warn('fade prewarm skipped', error); }
  fading.forEach((material, i) => { [material.transparent, material.opacity, material.depthWrite] = saved[i]; });
  setSeatLOD('OVERVIEW', profile);
}
/* V7 pitch: the Blender atlas carries everything the eye reads from afar. Close up, a tiled blade-detail layer (ambientCG Grass005, CC0) modulates the
   colour and tilts the normal in world space; it fades out between 12 and 60 m, so there is no tiling, no moiré and no cost at distance. */
let pitchDetail = null;
function patchPitch(material) {
  if (!pitchDetail) {
    const loader = new THREE.TextureLoader();
    pitchDetail = { color: loader.load(`${BASE}textures/grass_detail_color.jpg`, requestRender), normal: loader.load(`${BASE}textures/grass_detail_normal.jpg`, requestRender) };
    for (const t of Object.values(pitchDetail)) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso(); }
    pitchDetail.color.colorSpace = THREE.SRGBColorSpace;
  }
  material.onBeforeCompile = shader => {
    shader.uniforms.uGrassColor = { value: pitchDetail.color }; shader.uniforms.uGrassNormal = { value: pitchDetail.normal };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPitchWorld;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPitchWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPitchWorld; uniform sampler2D uGrassColor; uniform sampler2D uGrassNormal;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float pitchNear = 1.0 - smoothstep(12.0, 60.0, length(vViewPosition));
        vec2 pw = vPitchWorld.xz / 1.7;
        vec3 blades = texture2D(uGrassColor, pw).rgb, blades2 = texture2D(uGrassColor, pw * 0.23 + 0.31).rgb;
        float lum = dot(mix(blades, blades2, 0.4), vec3(0.299, 0.587, 0.114));
        diffuseColor.rgb *= mix(1.0, clamp(0.42 + lum * 1.45, 0.55, 1.5), pitchNear);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 dn = texture2D(uGrassNormal, vPitchWorld.xz / 1.7).xyz * 2.0 - 1.0;
          normal = normalize(normal + (viewMatrix * vec4(dn.x * 0.22, 0.0, -dn.y * 0.22, 0.0)).xyz * pitchNear);
        }`);
  };
  material.customProgramCacheKey = () => 'iacovone-pitch-v7';
}
/* (V6) Pitch: world-space macro colour variation (wear, patches, light/dark mowing drift) and a second, finer blade layer that
   fades out with distance, so the turf neither looks like one tiled bitmap nor moirés. */
function patchGrass(material) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGrassWorld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrassWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vGrassWorld;
        float gHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float gNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), f.x), f.y); }`)
      .replace('#include <map_fragment>', `
        #ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D( map, vMapUv );
          vec3 tileAverage = texture2D( map, vMapUv, 8.0 ).rgb;
          sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb, tileAverage, smoothstep( 8.0, 42.0, length( vViewPosition ) ) * 0.85 );
          diffuseColor *= sampledDiffuseColor;
        #endif
        {
          vec2 wp = vGrassWorld.xz;
          float macro = gNoise(wp * 0.035) * 0.5 + gNoise(wp * 0.11) * 0.3 + gNoise(wp * 0.45) * 0.2;
          diffuseColor.rgb *= mix(vec3(0.86, 0.93, 0.82), vec3(1.1, 1.07, 0.95), macro);
          float near = 1.0 - smoothstep(30.0, 140.0, length(vViewPosition));
          float blades = texture2D(map, wp * 0.85).g * 0.6 + texture2D(map, wp * 0.21 + 0.37).g * 0.4;
          diffuseColor.rgb *= mix(1.0, 1.0 + (blades - 0.5) * 1.5, near);
        }`);
  };
  material.customProgramCacheKey = () => 'iacovone-grass-v2';
}
/* Baked ground tiles repeat across 2 km and moiré at mid distance: fade their detail into
   the tile's own average colour (a high mip bias) as the surface gets farther away. */
function softenDistantDetail(material) {
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #ifdef USE_MAP
        vec4 sampledDiffuseColor = texture2D( map, vMapUv );
        vec3 tileAverage = texture2D( map, vMapUv, 12.0 ).rgb;
        sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb, tileAverage, smoothstep( 70.0, 360.0, length( vViewPosition ) ) * 0.88 );
        diffuseColor *= sampledDiffuseColor;
      #endif`)
      // The ground is a finite 1.8 km square: dissolve it into the horizon colour before its edge so the scene never shows a border.
      .replace('#include <fog_fragment>', `#include <fog_fragment>
      #ifdef USE_FOG
        gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, smoothstep( 420.0, 900.0, vFogDepth ) );
      #endif`);
  };
  material.customProgramCacheKey = () => 'soften-distant-detail-v2';
  material.needsUpdate = true;
}
/* The export's open ground is a dark teal-grey bitmap that reads as water or tarmac. Replace its colour map with a procedural
   dry Mediterranean earth (sandy grey, olive grass patches, pale stones); the tiling and distance fade of the original are kept. */
function retextureGround() {
  const materials = new Set();
  for (const entry of ctxMaterials) if (entry.material.name === 'URB_ground') materials.add(entry.material);
  stadium.traverse(object => { if (object.isMesh && object.material?.name === 'URB_ground') materials.add(object.material); });
  let seed = 31; const rand = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const size = 256, canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const g = canvas.getContext('2d'); g.fillStyle = '#a89f8a'; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 90; i++) { const x = rand() * size, y = rand() * size, r = 10 + rand() * 34; const grad = g.createRadialGradient(x, y, 0, x, y, r); const olive = rand() < 0.55; grad.addColorStop(0, olive ? 'rgba(122,128,86,0.35)' : 'rgba(196,184,158,0.35)'); grad.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = grad; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 4200; i++) { const v = 120 + rand() * 90 | 0; g.fillStyle = `rgba(${v},${v - 6},${v - 18},${0.12 + rand() * 0.25})`; g.fillRect(rand() * size, rand() * size, 1 + rand() * 2, 1 + rand() * 2); }
  const earth = new THREE.CanvasTexture(canvas); earth.colorSpace = THREE.SRGBColorSpace; earth.wrapS = earth.wrapT = THREE.RepeatWrapping; earth.anisotropy = maxAniso();
  for (const material of materials) {
    if (material.map) { earth.repeat.copy(material.map.repeat); earth.offset.copy(material.map.offset); }
    material.map = earth; material.normalMap = null; material.color.setHex(0xffffff); material.needsUpdate = true;
  }
}
/* Campo B: the exported turf is a dark flat bitmap; give it the same lighter yellow-green grass as the main pitch (same texture, own tiling). */
function retextureCampoB(grass) {
  const seen = new Set();
  stadium.traverse(object => {
    if (!object.isMesh || object.material?.name !== 'URB_field' || seen.has(object.material)) return;
    const material = object.material; seen.add(material);
    const map = grass.clone(); map.needsUpdate = true; map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(24, 16);
    Object.assign(material, { map, normalMap: null, roughness: 0.94 }); material.color.set(0x8cab76); material.needsUpdate = true;
    const tint = ctxMaterials.find(entry => entry.material === material); if (tint) tint.base.copy(material.color);   // updateContextTint() rebuilds the colour from this base
  });
}
function loadSurfaceTextures() {
  const loader = new THREE.TextureLoader();
  for (const [name, prefix] of [['URB_asphalt', 'asphalt'], ['M_Asphalt.001', 'asphalt'], ['M_Concrete.004', 'plaster']]) {
    const materials = new Set();
    stadium.traverse(object => { if (object.isMesh) for (const m of Array.isArray(object.material) ? object.material : [object.material]) if (m?.name === name) materials.add(m); });
    if (!materials.size) continue;
    const maps = {};
    for (const channel of ['diffuse', 'normal', 'roughness']) {
      maps[channel] = loader.load(`${BASE}textures/${prefix}_${channel}.jpg`, requestRender);
      maps[channel].wrapS = maps[channel].wrapT = THREE.RepeatWrapping; maps[channel].anisotropy = maxAniso();
      if (name === 'M_Asphalt.001') maps[channel].repeat.set(18, 14);
      if (name === 'M_Concrete.004') maps[channel].repeat.set(6, 2);
      if (channel === 'diffuse') maps[channel].colorSpace = THREE.SRGBColorSpace;
    }
    for (const material of materials) {
      Object.assign(material, { map: maps.diffuse, normalMap: maps.normal, roughnessMap: maps.roughness });
      if (prefix === 'asphalt') material.color.setRGB(...(name === 'M_Asphalt.001' ? [1.9, 1.8, 1.62] : [1.35, 1.3, 1.2])); else material.color.setHex(0xf0efe9);
      material.needsUpdate = true;
    }
  }
}

/* ───────────────────────── diagnostics (hidden by default) ───────────────────────── */
const debugPanel = $('#debug-panel'), debugText = $('#debug-metrics');
debugPanel.hidden = params.get('debug') !== '1';
function diagnostics() {
  const intervals = frameIntervals.filter(v => v < 200);
  return { frames: renderedFrames, step, profile, dpr, drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
    geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, fps: intervals.length ? 1000 / mean(intervals) : null,
    p95: percentile(intervals, 0.95), cpuMs: percentile(cpuTimes, 0.5), glbLoadMs: loadedAt === null ? null : loadedAt - started,
    seatInstances: seats?.seats.length ?? 0, seatDetail: seats?.detail, tod, hidden: document.hidden };
}
function publishDebug() {
  const d = diagnostics(), f = x => (x == null ? '—' : Number(x).toFixed(1));
  debugText.textContent = `fps ${f(d.fps)} · p95 ${f(d.p95)} ms · cpu ${f(d.cpuMs)} ms\ndraw ${d.drawCalls} · tri ${d.triangles.toLocaleString('it-IT')}\ndpr ${d.dpr} · ${d.profile} · ${d.step}`;
}

/* Test/benchmark hook. GPU time is measured with a synchronous read-back, so it
   does not depend on requestAnimationFrame (throttled in hidden/occluded panes). */
window.__iacovone = {
  scene, THREE, camera, controls, renderer, director, seats: () => seats, go, state: () => ({ step, sectorFocus, view: seatsView, seat: previewSeat?.id ?? null, selected: selection?.ids() ?? [], loaded, tod, introDone, travelling: director.active, roofOpacity, facadeOpacity, ctxDim, camera: camera.position.toArray().map(v => +v.toFixed(1)), fov: camera.fov }),
  diagnostics, snap: snapFades, finishIntro: () => { introSkip(); finishIntro(true); },
  setTod(t) { todTarget = tod = t; app.dataset.tod = t ? 'night' : 'day'; applyTod(); requestRender(); },
  seek(next, opts = {}) { go(next, { ...opts, instant: true }); renderFrame(performance.now()); },
  bench({ k = 10, dprs = [1, 1.5, 2], steps = ['explore', 'sector', 'seat'], shadowEveryFrame = false } = {}) {
    const gl = renderer.getContext(), px = new Uint8Array(4), results = [];
    const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const savedDpr = dpr;
    for (const name of steps) {
      go(name, { instant: true, sector: 'west' }); snapFades();
      for (const value of dprs) {
        renderer.setPixelRatio(value); renderer.setSize(viewport.clientWidth, viewport.clientHeight);
        for (let i = 0; i < 3; i++) { renderer.render(scene, camera); } sync();
        const start = performance.now();
        for (let i = 0; i < k; i++) { if (shadowEveryFrame) renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); }
        sync();
        const ms = (performance.now() - start) / k;
        results.push({ step: name, dpr: value, canvas: `${renderer.domElement.width}×${renderer.domElement.height}`, msPerFrame: +ms.toFixed(2), draw: renderer.info.render.calls, tri: renderer.info.render.triangles, shadowEveryFrame });
      }
    }
    dpr = savedDpr; renderer.setPixelRatio(dpr); renderer.setSize(viewport.clientWidth, viewport.clientHeight);
    return results;
  },
  // Sample the planned camera flight and report intersections with stands/concourse geometry.
  checkPath(next, opts = {}) {
    if (!loaded) return null;
    const stepName = next === 'seat' ? 'seats' : next, view = next === 'seat' ? 'preview' : opts.view ?? 'map';
    const sector = opts.sector ?? sectorFocus ?? 'west', seat = opts.seat ?? previewSeat ?? seats.representative(sector);
    const fromKey = camKey(), toKey = camKeyOf(stepName, view, stepName === 'explore' ? null : sector);
    const flight = plan(fromKey, toKey, { sector, seat });
    const curve = flight.via.length ? new THREE.CatmullRomCurve3([camera.position.clone(), ...flight.via, flight.shot.position], false, 'centripetal') : new THREE.LineCurve3(camera.position.clone(), flight.shot.position);
    const n = 160, hits = []; let prev = curve.getPoint(0), minClear = Infinity;
    const down = new THREE.Raycaster();
    for (let i = 1; i <= n; i++) {
      const p = curve.getPoint(i / n), dir = p.clone().sub(prev), len = dir.length();
      if (len > 0) { down.set(prev, dir.normalize()); down.far = len; if (down.intersectObjects(collision, false).length) hits.push(+(i / n).toFixed(2)); }
      down.set(p, V(0, -1, 0)); down.far = 400;
      const below = down.intersectObjects(collision, false)[0]; if (below) minClear = Math.min(minClear, below.distance);
      prev = p;
    }
    return { from: fromKey, to: toKey, samples: n, segmentHits: hits, minHeightAboveSurface: Number.isFinite(minClear) ? +minClear.toFixed(2) : null, duration: flight.duration };
  },
};

/* ───────────────────────── boot ───────────────────────── */
camera.aspect = viewport.clientWidth / viewport.clientHeight; camera.updateProjectionMatrix();
camera.position.set(-430, 250, 430); controls.target.set(0, 0, 0);
applyProfile(); applyTod();
await MeshoptDecoder.ready;
new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(`${BASE}iacovone-v4-professional-web.glb`, onModel,
  event => { if (event.total) progress.style.width = `${Math.round(event.loaded / event.total * 90)}%`; },
  error => { console.error(error); $('.intro .sub').textContent = 'Impossibile caricare il modello 3D.'; });
progress.style.width = '8%';
