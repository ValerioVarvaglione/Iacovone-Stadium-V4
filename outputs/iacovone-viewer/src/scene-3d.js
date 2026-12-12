import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { batchStatic, instanceColumns } from './batch-static.js';
import { batchUrban } from './batch-urban.js';
import { QualityGovernor, initialProfile } from './adaptive-quality.js';
import { createRenderer, watchContext } from './renderer-adapter.js';
import { createPilotLod } from './lod-pilot.js';
import { createUrbanPolicy } from './urban-filter.js';
import { createSeatRenderer } from './seats.js';
import { createTerraces } from './terraces.js';
import { BRANDING } from './branding.js';
import { buildTunnel, buildCornerFlags } from './stadium-details.js';
import { crownFor, isCrown } from './vegetation.js';
import { createExpandedMetalMaps, applyExpandedMetal, projectFacadeUVs } from './expanded-metal.js';
import { createCladdingMaps, applyCladding, applyRoofSeams, projectCladdingUVs, CLAD } from './cladding-v10.js';
import { createSign, adoptSign, fitSignPlane } from './signage.js';
import { categoryOf, channelOfCategory } from './visibility-matrix.js';
import { applyVertexAO } from './vertex-ao.js';
import { createSky } from './sky.js';
import { createDirector, ease, OrbitCurve } from './director.js';
import { motionProfile, easingOf, usesOrbit, fadeWindowFor, fadeAt } from './camera-motion.js';
import { representativeSeat, tierOf } from './seat-layout.js';
import { config, assetUrl } from './release-config.js';
import { diag, parseUA, report as diagReport } from './diagnostics.js';
import { createAssetState, createProgressiveLoader, fetchManifest, manifestUrlFor } from './progressive-v10.js';      // R3 ASSET: core-first loading, see progressive-v10.js

const BASE = import.meta.env.BASE_URL;   // '/' for the local launcher, './' for the static (GitHub Pages) build

/* The 3D scene is a lazily loaded module: main-premium.js owns the UI, the booking flow and the step state, and calls into this file for the camera,
   the model and the seat meshes. Everything below used to live at module level; it is now inside startScene(host) so the UI can run without it.
   host = { app, viewport, params, layout(), onStep(), onFrame(), onProgress(), onLoaded(), onError(), hideIntro(), hideHint(), pickSector(), pickSeat() } */
export async function startScene(host) {
/* ───────────────────────── setup ───────────────────────── */
const { params, app, viewport } = host;
const CFG = host.config ?? config();      // R3: effective configuration (release defaults + allowed overrides + recovery level), see release-config.js
const $ = selector => document.querySelector(selector);
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
let reduced = reducedQuery.matches;
reducedQuery.addEventListener('change', event => { reduced = event.matches; });

/* V9: the haze is lighter (live-build review: too milky). Geometry defects are fixed in the model, never hidden by fog. */
const FOG_DAY = 0.00036, FOG_NIGHT = 0.00058;
const capMetal = value => (CFG.recoveryPlan.pmrem ? value : Math.min(value, 0.2));      // R3 recovery 2 has no environment map: a metal without one renders black, so the metalness is capped
const { renderer, report: rendererReport } = createRenderer(THREE, { params, recovery: CFG.recoveryLevel });      // V9 adapter: truthful backend report, WebGL2 in production
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.debug.onShaderError = (gl, program, vertexShader, fragmentShader) => diag.shaderError({ program: String(program?.__webglProgramName ?? ''), log: String(gl.getProgramInfoLog(program) ?? '').slice(0, 300), vs: String(gl.getShaderInfoLog(vertexShader) ?? '').slice(0, 300), fs: String(gl.getShaderInfoLog(fragmentShader) ?? '').slice(0, 300) });   // R3 ?debug=1
diag.mark('rendererCreated');
renderer.toneMapping = THREE.NeutralToneMapping;      // keeps club colours saturated; ACES washed them out
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;                // the sun never moves: re-render shadows only when needed
viewport.append(renderer.domElement);
watchContext(renderer.domElement, rendererReport, { onLost: () => diag.contextEvent('lost'), onRestored: () => { diag.contextEvent('restored'); shadowDirty = true; requestRender(); }, onFailed: () => { diag.contextEvent('not restored within the grace period'); host.onError(new Error('WebGL context lost'), 'context-lost'); } });

const scene = new THREE.Scene();
const sky = createSky(); scene.add(sky.mesh);
scene.fog = new THREE.FogExp2(0xdbe7f1, FOG_DAY);
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 2400);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.09; controls.enablePan = false;
controls.rotateSpeed = 0.7; controls.autoRotateSpeed = 0.35;
const director = createDirector({ camera, controls });

/* V6 orientation fix: day lighting turned 180° about the vertical axis (+x = north): the sun now stands in the south-west, as an afternoon sun in Taranto does,
   and lights the Tribuna Ovest façade that carries the sign; the hero camera and the intro flight were turned with it so the composition is unchanged. */
const hemi = new THREE.HemisphereLight(0xdde7f0, 0x9a8f78, 0.6); scene.add(hemi);
if (!CFG.recoveryPlan.pmrem) scene.add(new THREE.AmbientLight(0xdfe8f2, 1.4));      // R3 recovery 2: no environment map, so the lit side must come from somewhere (cheap, no extra pass)
const sun = new THREE.DirectionalLight(0xfff1dc, 2.8); sun.position.set(-120, 141, -90);
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 130, bottom: -130, near: 20, far: 460 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6; scene.add(sun, sun.target);
const moon = new THREE.DirectionalLight(0x8fb2ff, 0, 0); moon.position.set(90, 140, 60); scene.add(moon);
const fieldLights = [];
const grassMaterials = [];   // lit by the floodlights at night: a soft emissive term keeps the pitch readable
for (const z of [-45, 45]) { const light = new THREE.PointLight(0xe8f0ff, 0, 105, 1); light.position.set(0, 24, z); scene.add(light); fieldLights.push(light); }

/* ───────────────────────── quality / performance ───────────────────────── */
const frameIntervals = [], cpuTimes = [];
let qualityChoice = (params.get('quality') || 'auto').toUpperCase();
let profile = 'MEDIUM', dprMax = 1.5, dpr = 1.5, renderedFrames = 0, lastFrame = null;
/* V9: AUTO is a hysteresis governor (src/adaptive-quality.js): pixel ratio first, then profile, never during a flight, never ping-pong. A manual ?quality= choice bypasses it. */
const governor = qualityChoice === 'AUTO' ? new QualityGovernor({
  profile: initialProfile({ deviceMemory: navigator.deviceMemory, hardwareConcurrency: navigator.hardwareConcurrency, coarsePointer: matchMedia('(pointer: coarse)').matches, shortSide: Math.min(innerWidth, innerHeight) }),
  devicePixelRatio }) : null;
function profileFromChoice() {
  if (['LOW', 'MEDIUM', 'HIGH', 'ULTRA'].includes(qualityChoice)) return qualityChoice;
  return governor.profile;
}
function applyProfile() {
  profile = profileFromChoice();
  dprMax = Math.min(devicePixelRatio, CFG.recoveryPlan.dprCap, profile === 'LOW' ? 1 : profile === 'MEDIUM' ? 1.5 : profile === 'HIGH' ? 2 : 2.5);   // R3: recovery caps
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
let dayHorizon = null;
function horizonOf(texture) {                 // mean linear colour of the equirect rows between 0.5° and 4.5° elevation, all azimuths
  const { data, width, height } = texture.image, out = new THREE.Color(0, 0, 0); let n = 0;
  const half = data instanceof Uint16Array, read = i => (half ? THREE.DataUtils.fromHalfFloat(data[i]) : data[i]);
  for (let el = 0.5; el <= 4.5; el += 1) {
    const row = Math.min(height - 1, Math.floor((0.5 - el / 180) * height));
    for (let x = 0; x < width; x += 4) { const i = (row * width + x) * 4; out.r += read(i); out.g += read(i + 1); out.b += read(i + 2); n++; }
  }
  return out.multiplyScalar(1 / n);
}
const envs = CFG.recoveryPlan.pmrem ? { day: sky.bakeEnvironment(renderer, 0), night: sky.bakeEnvironment(renderer, 1) } : { day: null, night: null };   // recovery 2: no PMREM at all   // procedural first frame
/* V7: photographic HDRI (Poly Haven, CC0): daytime sky background + image-based light. Prepared by pbr/prepare_hdri.py (sun rotated to the light's azimuth, solar disc clamped).
   R3: not loaded when the release sky (B/C of atmosphere-v10) replaces it anyway (1.2 MB + float decode + PMREM saved on phones) nor in recovery mode. */
if (CFG.hdri) {
  const loader = new RGBELoader(), pmrem = new THREE.PMREMGenerator(renderer);
  loader.loadAsync(assetUrl('hdri/sky_day_1k.hdr', BASE)).then(day => {
    day.mapping = THREE.EquirectangularReflectionMapping; day.minFilter = day.magFilter = THREE.LinearFilter;
    envs.day = pmrem.fromEquirectangular(day).texture; pmrem.dispose();      // night keeps the procedural environment
    dayHorizon = horizonOf(day);        // fog = the HDRI's own haze just above the horizon: the ground fades into the sky without a visible band
    sky.useHDRI(day); scene.environment = null; applyTod(); requestRender();
  }).catch(error => { console.warn('HDRI not loaded, procedural sky kept', error); diag.asset({ url: 'hdri/sky_day_1k.hdr', kind: 'hdri', ok: false, error }); });
}
const roof = [], facade = [], envelopeBase = [], signs = [];   // facade = cladding skin only (fades); envelopeBase = ground-floor plinth/glazing (always drawn)
const lerp = THREE.MathUtils.lerp, tmpColor = new THREE.Color(), tmpColor2 = new THREE.Color();
let envV10 = null;      // V10 environment pilot (?env=v10, dev server / LAN build only): see src/environment-v10.js
const V10_SKIN = /V51|V10_(skin|membrane)/;      // V10: the V9 module skin/roof and the continuous V10 skin/membrane of the architectural sample share the skin treatment
const ENV_SWAP = { day: 0.04, night: 1.0 };      // calibrated with scripts/v9/tod-continuity.mjs
function applyTod() {
  sky.apply(tod);
  sky.horizonColor(scene.fog.color);
  if (dayHorizon) scene.fog.color.lerp(dayHorizon, 1 - tod);
  sky.uniforms.uHaze.value.copy(scene.fog.color);
  scene.fog.density = lerp(FOG_DAY, FOG_NIGHT, tod);
  const useNight = tod > 0.5;
  if (scene.environment !== (useNight ? envs.night : envs.day)) scene.environment = useNight ? envs.night : envs.day;
  // V9: the day→night switch of the IBL map used to be a hard cut at tod 0.5 (mean image luminance dropped ~18 % between two consecutive 0.01 steps). Each side now meets
  // the other at the same lighting energy: the day map (which carries almost all the IBL energy) fades out between tod 0.1 and 0.5 down to ENV_SWAP.day, and the night map starts at ENV_SWAP.night.
  scene.environmentIntensity = tod <= 0.5 ? lerp(1.0, ENV_SWAP.day, THREE.MathUtils.smoothstep(tod, 0.1, 0.5)) : lerp(ENV_SWAP.night, 0.8, (tod - 0.5) / 0.5);
  hemi.color.set(0xdde7f0).lerp(tmpColor.set(0x3a5a96), tod);
  hemi.groundColor.set(0x9a8f78).lerp(tmpColor.set(0x1a1c2c), tod);
  hemi.intensity = lerp(0.3, 0.55, tod);       // V7: the HDRI carries the sky light by day
  sun.intensity = lerp(2.8, 0, tod); moon.intensity = lerp(0, 1.1, tod);
  fieldLights.forEach(light => { light.intensity = lerp(0, 520, tod); });
  renderer.toneMappingExposure = lerp(1.0, 1.15, tod);
  for (const object of roof) {
    const material = object.material;
    material.color.copy(object.userData.dayColor).multiplyScalar(lerp(1, object.name.includes('perimeter_skin') ? 0.16 : 0.5, tod));
    material.metalness = capMetal(lerp(object.userData.dayMetalness ?? (V10_SKIN.test(object.name) ? 0.38 : 0.55), 0.2, tod));
  }
  for (const object of [...facade, ...envelopeBase]) {
    const material = object.material;
    if (V10_SKIN.test(object.name)) {
      material.metalness = capMetal(lerp(0.9, 0.55, tod));
      material.emissive.set(0x000000).lerp(tmpColor.set(0x8da4b8), tod); material.emissiveIntensity = lerp(0, 0.3, tod);
    } else {
      const continuous = object.name.includes('continuous');
      material.metalness = capMetal(lerp(0.65, 0.3, tod));
      material.emissive.set(0x16232c).lerp(tmpColor.set(continuous ? 0x7696c5 : 0x1b395c), tod);
      material.emissiveIntensity = lerp(0.08, continuous ? 0.75 : 0.22, tod);
    }
  }
  for (const material of grassMaterials) { material.emissive.set(0xcfe0d0); material.emissiveIntensity = lerp(0, 0.06, tod); material.color.setScalar(lerp(1, 0.27, tod)); }   // V7: the pitch atlas is the emissive map, kept low so the floodlights (not a flat glow) shape the night grass
  for (const sign of signs) sign.setNight(tod);
  updateContextTint();
  envV10?.update(tod);
  // V9: no shadowDirty here. The shadow map depends only on casters and focus (the sun never moves), not on the time of day: re-rendering it on every frame of the
  // transition (80 of 80 frames measured) was the avoidable cost behind the stutter on slow GPUs.
}

/* ───────────────────────── scene state ───────────────────────── */
let stadium = null, loaded = false, rowTargets = [], urbanMeshes = [], ctxMaterials = [], collision = [];
const assetState = createAssetState(); let progressive = null, revealing = [];      // R3 ASSET: window.__iacovone.assets; secondary parts fading in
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
/* Desktop: the info panel covers the left part of the canvas. Slide the subject right by half of the covered fraction of the view width (at the target)
   so it stays centred in the free area. On phones the bottom sheet is handled by the camera view offset instead (see updateViewOffset). */
const panelFraction = () => { const L = host.layout(); return L.mode === 'panel' ? Math.min(0.5, L.left / Math.max(1, innerWidth)) : 0; };
function compose(shot) {
  const f = panelFraction();
  if (!f) return shot;
  const forward = shot.target.clone().sub(shot.position), distance = forward.length();
  const right = forward.normalize().cross(V(0, 1, 0)).normalize();
  const shift = (f / 2) * 2 * distance * Math.tan(THREE.MathUtils.degToRad(shot.fov) / 2) * camera.aspect;
  shot.position.addScaledVector(right, -shift); shot.target.addScaledVector(right, -shift);
  return shot;
}
const portrait = () => camera.aspect < 0.8;
/* V9: the hero is SOLVED, not tuned per device. The stadium's plan-view bounding corners (roof and base) are projected through the candidate camera; the distance is the
   smallest one for which they fit the area the UI leaves free (viewport minus app bar, minus side panel on desktop or bottom sheet on phones), with a margin.
   V7 used fixed multipliers: right on 16:10 desktops, but on phones and 4:3 tablets the stadium was cropped at the sides (live-build regression). */
let stadiumCorners = null;
function stadiumBounds() {
  if (stadiumCorners || !stadium) return stadiumCorners;
  const box = new THREE.Box3(); stadium.updateMatrixWorld(true);
  stadium.traverse(object => { if (object.isMesh && /^(FACADE_|ROOF_|TRUSS_|BASE_V51)/.test(object.name)) box.expandByObject(object); });
  if (box.isEmpty()) return null;
  stadiumCorners = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) stadiumCorners.push(V(x, y, z));
  return stadiumCorners;
}
const HERO_MARGIN = 0.94, HERO_MAX_DISTANCE = 470;
function fitHero(target, dir, fov0) {
  const corners = stadiumBounds(); if (!corners) return null;
  const L = host.layout(), W = viewport.clientWidth, H = viewport.clientHeight;
  const freeW = L.mode === 'panel' ? W - L.left : W, freeH = H - L.top - (L.mode === 'sheet' ? L.bottom : 0);
  const probe = camera.clone(); probe.aspect = W / H; probe.near = 1; probe.far = 3000; probe.clearViewOffset?.();
  const extent = (distance, fov) => {
    probe.fov = fov; probe.updateProjectionMatrix(); probe.position.copy(target).addScaledVector(dir, distance); probe.lookAt(target); probe.updateMatrixWorld(true);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const c of corners) { const p = c.clone().project(probe); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    return { w: (x1 - x0) / 2 * W, h: (y1 - y0) / 2 * H, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  };
  const fits = (d, fov) => { const e = extent(d, fov); return e.w <= freeW * HERO_MARGIN && e.h <= freeH * HERO_MARGIN; };
  let fov = fov0, lo = 120, hi = HERO_MAX_DISTANCE;
  while (!fits(hi, fov) && fov < fov0 + 14) fov += 2;                 // very narrow screens: widen the lens before leaving the orbit limit
  if (fits(lo, fov)) hi = lo; else for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (fits(mid, fov)) hi = mid; else lo = mid; }
  // recentre: slide camera and target together so the middle of the stadium sits in the middle of the free area
  const e = extent(hi, fov), tan = Math.tan(THREE.MathUtils.degToRad(fov) / 2), right = V().crossVectors(V(0, 1, 0), dir).normalize(), up = V().crossVectors(dir, right).normalize();
  const shift = right.multiplyScalar(e.cx * tan * (W / H) * hi).addScaledVector(up, e.cy * tan * hi);
  return { distance: hi, fov, shift };
}
/* Hero direction as (azimuth, elevation). Azimuth is measured from the -z axis (Tribuna Ovest, the façade with the sign) towards -x. */
const heroDirection = () => (portrait() ? V(-95, 105, -210) : V(-120, 105, -215)).normalize();
const heroAngles = () => { const d = heroDirection(); return { az: Math.atan2(-d.x, -d.z), el: Math.asin(d.y) }; };
const directionFrom = (az, el) => V(-Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
/* `pose` (V9 intro) offsets the hero: { az, el } absolute angles in radians and `scale` multiplying the solved distance. The stadium is always fitted
   by the same solver, so every pose of the intro keeps the whole structure inside the area the UI leaves free. */
function heroShot(pose = null) {
  // V7 live review: cinematic three-quarter aerial on the west/north-west diagonal (sign readable, orientation unchanged) at ~23° elevation. V9: distance and lens solved by fitHero().
  let fov = portrait() ? 50 : 36; const target = V(0, 6, 0), dir = pose ? directionFrom(pose.az, pose.el) : heroDirection();
  let distance;
  const solved = fitHero(target, dir, fov);
  let shift = null;
  if (solved) ({ distance, fov, shift } = solved);
  else { const widen = 1 + 0.8 * panelFraction(); distance = portrait() ? Math.min(Math.max(fitDistance(86, fov) * 1.24, 200), 470) : Math.min(Math.max(290 * (1.6 / camera.aspect) * widen, 235), 430); }
  const scale = pose?.scale ?? 1;
  distance *= scale; if (shift) shift.multiplyScalar(scale);            // recentring offset is proportional to the distance
  const centre = shift ? target.clone().add(shift) : target;
  return compose({ position: centre.clone().addScaledVector(dir, distance), target: centre, fov });
}
/* ───── V9 cinematic intro: ONE sequence (replaces the 5.2 s flight from 650 m and the 7 s auto-rotation) ─────
   The stadium is the subject from the first frame: the camera starts LOW and CLOSE on the façade with the sign (about 77 % of the free width on desktop),
   drifts along a short orbital arc towards the hero azimuth while climbing a few degrees and gliding in, and comes to rest exactly on the hero shot.
   Every pose is solved by the hero solver, so the whole structure stays in frame and clear of the UI. Desktop and phones have their own arcs. */
const rad = THREE.MathUtils.degToRad;
const INTRO_ARCS = {
  desktop: { az0: rad(-6), el0: rad(15), scale0: 1.2, duration: 3.8 },     // landscape: wide, low reveal, 35° of orbit, +8° of elevation, 20 % dolly
  phone: { az0: rad(6), el0: rad(19), scale0: 1.12, duration: 3.0 },         // portrait: shorter, 18° of orbit, +6° of elevation, 12 % dolly
};
const CAMERA_FLOOR = 30;                                                     // metres above the ground: collision guard (the planned arc stays above ~80 m)
function introPlan() {
  const arc = portrait() ? INTRO_ARCS.phone : INTRO_ARCS.desktop, end = heroAngles();
  const poseAt = u => heroShot({ az: THREE.MathUtils.lerp(arc.az0, end.az, u), el: THREE.MathUtils.lerp(arc.el0, end.el, u), scale: THREE.MathUtils.lerp(arc.scale0, 1, u) * (1 + 0.05 * Math.sin(Math.PI * u)) });   // +5 % bulge mid-arc: a diagonal view of the rectangle is wider than either end pose
  const shots = [poseAt(0), poseAt(0.34), poseAt(0.67), poseAt(1)];
  return { duration: arc.duration, start: shots[0], via: shots.slice(1, 3), end: shots[3], arc };
}
function overviewShot() {
  const fov = portrait() ? 50 : 40, dir = V(0, 1.0, 0.64).normalize(), target = V(0, 2, 0);   // V6: ~57° elevation (was 35°) so every stand reads from above, not as a foreshortened strip
  const distance = Math.min(Math.max(fitDistance(portrait() ? 134 : 112, fov) * (1 + 0.8 * panelFraction()), 250), 600);
  return compose({ position: target.clone().addScaledVector(dir, distance), target, fov });
}
function focusShot(sector) {
  const info = SECTORS[sector], n = V(...info.n), perp = V(n.z, 0, -n.x);
  const centre = n.clone().multiplyScalar(sector === 'north' || sector === 'south' ? 68 : 52).setY(7);
  const f = Math.max(1, (portrait() ? 1.45 : 1.1) / camera.aspect);   // phones: pull back so the whole stand fits the narrow width
  const position = centre.clone().addScaledVector(n, -104 * f).addScaledVector(perp, 22).setY(92 * f);   // V6: raised (66→92 m) to look down onto the whole stand
  return compose({ position, target: centre.clone().addScaledVector(n, 8).setY(5), fov: 40 });
}
/* Seated eye position: ~1.18 m above the tread, looking along the row normal blended with the pitch centre. */
/* R3: the last two rows of the lower ring sit BEHIND the concrete body of the stand (the eye is 1.4 m from the back of a wall and ~1 m under the mezzanine: the view was a dark wall, owner report L-16-0089).
   The architecture and the seat ids stay as they are; the PREVIEW camera of such a seat is taken from the nearest row ahead whose line of sight is free (the preview is already declared «rappresentativa»).
   Pure runtime: one short ray per seat, cached; only back rows of a tier are ever moved, never more than 4 rows. */
const eyeCache = new Map(); let eyeBlockers = null;
function clearEyePosition(seat, position, facing) {
  if (!stadium) return position;
  const tier = tierOf(seat.tier);
  if (!tier || seat.row < tier.rows - 3) return position;
  if (eyeCache.has(seat.id)) return eyeCache.get(seat.id).clone();
  if (!eyeBlockers) { eyeBlockers = []; stadium.traverse(o => { if (o.isMesh && /^STRUCT_(lower|upper)_stand_body|^STRUCT_mezzanine/.test(o.name)) eyeBlockers.push(o); }); }
  const ray = new THREE.Raycaster(); ray.near = 0; ray.far = 3;
  const blocked = p => { ray.set(p, facing); return ray.intersectObjects(eyeBlockers, false).length > 0; };
  let result = position, k = 0;
  while (blocked(result) && k < 4) { k++; result = position.clone().addScaledVector(facing, tier.step * k); result.y -= tier.rise * k; }
  if (k >= 4 && blocked(result)) result = position;                // never found a free row: keep the original pose rather than invent one
  eyeCache.set(seat.id, result.clone()); return result;
}
function eyeShot(seat) {
  const floor = seat.floorY ?? seat.y - 0.12;
  const facing = V(-Math.sin(seat.yaw ?? Math.atan2(seat.x, seat.z)), 0, -Math.cos(seat.yaw ?? Math.atan2(seat.x, seat.z)));
  const position = clearEyePosition(seat, V(seat.x, floor + 1.18, seat.z), facing);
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

/* V10 experiment (?cam=fast): lighter flights AFTER the intro. Without the flag plan() below is untouched (V9 behaviour by construction). */
/* R3: ?motion=smooth|cinematic selects an experimental motion profile (camera-motion.js); `?cam=fast` alone stays the R2 reference. A profile implies the fast engine (interruptible flights, seat glide). */
const MOTION = motionProfile(params.get('motion'));
const CAM_FAST = params.get('cam') === 'fast' || MOTION !== null;
const FAST_MS = { explore_overview: 900, explore_focus: 950, explore_drawer: 950, overview_focus: 500, overview_drawer: 550, focus_drawer: 400, drawer_focus: 400,
  focus_overview: 500, drawer_overview: 500, overview_explore: 900, focus_explore: 950, drawer_explore: 950, eye_explore: 1000, eye_overview: 850, eye_focus: 800, eye_drawer: 800,
  drawer_eye: 800, focus_eye: 850, overview_eye: 950, explore_eye: 1000 };
function planFast(fromKey, toKey, ctx = {}) {
  const shot = toKey === 'explore' ? heroShot() : toKey === 'overview' ? overviewShot() : toKey === 'eye' ? eyeShot(ctx.seat) : focusShot(ctx.sector);
  const duration = (FAST_MS[`${fromKey}_${toKey}`] ?? 800) / 1000;
  const via = fromKey === 'eye' && toKey === 'explore' ? [V(seatApproach(ctx.seat).x * 0.35, 110, seatApproach(ctx.seat).z * 0.35)] : [];   // one lift over the pitch, only to leave the bowl; every other flight is a straight line
  return { fromKey, toKey, shot, via, duration, easing: ease.inOutCubic, frame: shot.position.distanceTo(camera.position) < 40 ? 0 : 0.25, minDuration: 0.15, carry: 0.35 };   // frame: keep the pitch in view on long flights only; a near-static flight must not swing the view towards it and back
}
/* R3 motion profile: same poses and via points as planFast, but C2 easing, roll-free orientation, an arc about the stadium for the exterior <-> stand flights,
   a flight clock that a long frame cannot skip, and no flight at all when the camera already is on the destination pose (ring -> area share one pose). */
function planMotion(fromKey, toKey, ctx = {}) {
  const base = planFast(fromKey, toKey, ctx), shot = base.shot, profileOf = MOTION;
  const ms = profileOf.ms[`${fromKey}_${toKey}`] ?? 900;
  const here = camera.position, still = here.distanceTo(shot.position) < 0.5 && Math.abs(camera.fov - shot.fov) < 0.2;
  const orbit = profileOf.orbit && usesOrbit(fromKey, toKey) && here.distanceTo(shot.position) > 60;
  const curve = orbit ? new OrbitCurve(here.clone(), shot.position.clone(), V(0, 0, 0), profileOf.orbitSwell) : null;
  return { ...base, via: orbit ? [] : base.via, curve, duration: still ? 0 : ms / 1000, easing: easingOf(profileOf.ease), minDuration: 0.15,
    frame: orbit ? 0.15 : here.distanceTo(shot.position) < 40 ? 0 : profileOf.frameLong,
    opts: { quintic: true, level: true, stallGuard: profileOf.stallGuardMs, fovWithRotation: true, curve, rotEase: orbit ? null : easingOf(profileOf.rotation) } };
}
/* Build the flight between two camera keys. Shared by go() and the path probe. */
function plan(fromKey, toKey, ctx = {}) {
  if (MOTION) return planMotion(fromKey, toKey, ctx);
  if (CAM_FAST) return planFast(fromKey, toKey, ctx);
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
    shot = focusShot(ctx.sector);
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

/* The bottom sheet hides part of the canvas on phones: shift the image so the subject stays centred in the free area. The offset eases toward its target in
   the render loop, so snapping the sheet never makes the scene jump and dragging the sheet never moves the camera (the target is only updated on settle). */
let offsetY = 0, offsetTarget = 0;
function updateViewOffset() {
  const L = host.layout(), w = viewport.clientWidth, h = viewport.clientHeight;
  if (L.mode !== 'sheet') offsetTarget = 0;
  else { const free = Math.max(120, h - L.top - L.bottom), centre = L.top + free / 2; offsetTarget = Math.round(h / 2 - centre); }
  if (reduced) offsetY = offsetTarget;
  applyViewOffset(w, h); requestRender();
}
function applyViewOffset(w = viewport.clientWidth, h = viewport.clientHeight) {
  if (Math.abs(offsetY) < 0.5 && Math.abs(offsetTarget) < 0.5) { offsetY = 0; if (camera.view?.enabled) camera.clearViewOffset(); return; }
  camera.setViewOffset(w, h, 0, Math.round(offsetY), w, h);
}
let offsetVel = 0;       // R3 motion profiles: the image shift (bottom sheet) is a critically damped spring, so it starts with zero velocity instead of the exponential's maximum
function stepViewOffset(dt) {
  if (offsetY === offsetTarget) { offsetVel = 0; return false; }
  if (MOTION) {
    const w = 16, n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
    for (let i = 0; i < n; i++) { offsetVel += (-2 * w * offsetVel - w * w * (offsetY - offsetTarget)) * h; offsetY += offsetVel * h; }
    if (Math.abs(offsetY - offsetTarget) < 0.5 && Math.abs(offsetVel) < 8) { offsetY = offsetTarget; offsetVel = 0; }
    applyViewOffset(); return offsetY !== offsetTarget;
  }
  const k = 1 - Math.exp(-dt * 10); offsetY += (offsetTarget - offsetY) * k;
  if (Math.abs(offsetY - offsetTarget) < 0.5) offsetY = offsetTarget;
  applyViewOffset(); return offsetY !== offsetTarget;
}

/* ───────────────────────── step machine ─────────────────────────
   step: explore → sector (3D choice) → seats (map · summary · preview)
   The seat selection never moves the camera; only the four meaningful transitions do:
   exterior → sector, sector → seat preview, preview → selection, anything → exterior. */
const lodOfKey = { explore: 'OVERVIEW', overview: 'SECTOR', focus: 'SECTOR', drawer: 'SECTOR', eye: 'SEAT' };
let seatsView = 'map', previewSeat = null;
const flightArgs = (flight, duration) => ({ position: flight.shot.position, target: flight.shot.target, aim: flight.shot.aim, subject: V(0, 3, 0), frame: flight.frame ?? 0.7, minDuration: flight.minDuration, carry: flight.carry,
  fov: flight.shot.fov, via: flight.via, duration, easing: flight.easing, ...(flight.opts ?? {}) });
function go(next, opts = {}) {
  if (!loaded) return;
  if (next === 'seat') { next = 'seats'; opts = { view: 'preview', ...opts }; }          // legacy alias used by tests
  if (next === 'seats' && !(opts.sector ?? opts.seat?.sector ?? sectorFocus)) next = 'sector';
  const fromKey = camKey(), fromSeat = previewSeat;
  let view = 'map';
  if (next === 'explore') sectorFocus = null;
  else if (next === 'sector') sectorFocus = opts.sector ?? null;
  else { sectorFocus = opts.sector ?? opts.seat?.sector ?? sectorFocus; view = opts.view ?? 'map'; if (view === 'preview') previewSeat = opts.seat ?? previewSeat ?? host.representative(sectorFocus); }
  const toKey = camKeyOf(next, view, sectorFocus);
  if (fromKey === toKey && fromKey !== 'eye' && !opts.force) { step = next; seatsView = view; app.dataset.step = next; host.onStep({ step: next, view, sector: sectorFocus, seat: previewSeat, opts }); return; }
  const flight = plan(fromKey, toKey, { sector: sectorFocus, seat: toKey === 'eye' ? previewSeat : (fromSeat ?? previewSeat) });
  const previous = step;
  step = next; seatsView = view; app.dataset.step = next;
  seats.setSelectionVisible(toKey !== 'eye');                          // no beams, rings or markers inside the immersive seat view
  introSkip();
  travel = { from: fromKey, to: toKey }; glide = false; braking = null; flightEnd = flight.shot.position;
  controls.enabled = false; controls.autoRotate = false; autoRotateUntil = 0;
  host.hideHint();
  if (fromKey === 'eye') setShadowFocus(null);
  if (toKey !== 'explore') { lod = lodOfKey[toKey]; setSeatLOD(lod, profile, toKey === 'eye' ? previewSeat : flight.shot.position); }
  updateContextVisibility();
  ctxDimTarget = toKey === 'explore' ? 0 : toKey === 'eye' ? 0.3 : 0.5;
  host.onStep({ step: next, view, sector: sectorFocus, seat: previewSeat, opts, previous });
  const duration = opts.instant || reduced ? 0 : flight.duration;
  // The director owns the camera during a flight, and an instant change must not be clamped by the previous step's limits.
  if (duration === 0) applyConstraints(toKey); else releaseConstraints();
  fadePlan = MOTION && duration > 0 ? { from: { roof: roofOpacity, facade: facadeOpacity, ctx: ctxDim }, to: { ...fadeTargetsFor(toKey, fromKey), ctx: ctxDimTarget }, win: fadeWindowFor(fromKey, toKey) } : null;
  director.fly({
    ...flightArgs(flight, duration),
    onDone() {
      if (fadePlan) { roofOpacity = fadePlan.to.roof; facadeOpacity = fadePlan.to.facade; ctxDim = fadePlan.to.ctx; }
      fadePlan = null;
      travel = null;
      if (toKey === 'explore') { lod = 'OVERVIEW'; setSeatLOD(lod, profile); updateContextVisibility(); autoRotateUntil = 0; }
      applyConstraints(toKey);
      if (toKey === 'eye') setShadowFocus(V(previewSeat.x, previewSeat.floorY ?? previewSeat.y, previewSeat.z));
      controls.enabled = true; shadowDirty = true; requestRender();
    },
  });
  if (duration === 0) snapFades();
  requestRender();
}
/* Preview → another selected seat: a quick dip to black instead of a flight between neighbouring seats. */
let glide = false;      // ?cam=fast: a short flight between two seats of the preview (the camera key stays 'eye')
function switchPreviewSeat(seat) {
  if (CAM_FAST && !reduced && seat && seat !== previewSeat && camKey() === 'eye') { glideToSeat(seat); return; }
  if (!seat || seat === previewSeat || director.active) return;
  previewSeat = seat; seats.setSelectionVisible(false);
  if (reduced) { applyEye(); return; }
  fadeCut.classList.add('on');
  setTimeout(() => { applyEye(); fadeCut.classList.remove('on'); }, 190);
}
/* ?cam=fast: neighbouring seats (≤ 45 m): ~300 ms glide that can be redirected or stopped; distant ones: a ~100 ms dip to black (no straight line through the stand). */
function glideToSeat(seat) {
  const shot = eyeShot(seat), here = camera.position, far = here.distanceTo(shot.position) > 45;
  previewSeat = seat; seats.setSelectionVisible(false);
  if (far) {
    director.cancel(); glide = false; travel = null;
    const dip = MOTION ? MOTION.seatFarDipMs : 90;
    fadeCut.style.transitionDuration = `${dip}ms`; fadeCut.classList.add('on');
    setTimeout(() => { applyEye(); fadeCut.classList.remove('on'); setTimeout(() => { fadeCut.style.transitionDuration = ''; }, dip + 30); }, dip + 10);
    return;
  }
  introSkip(); travel = null; glide = true; braking = null; flightEnd = shot.position; controls.enabled = false; releaseConstraints();
  setSeatLOD('SEAT', profile, previewSeat);
  director.fly({ position: shot.position, target: shot.target, aim: shot.aim, fov: shot.fov, duration: MOTION ? MOTION.seatMs / 1000 : 0.3, easing: MOTION ? easingOf(MOTION.ease) : ease.inOutCubic, minDuration: 0.15, carry: 0.35,
    ...(MOTION ? { quintic: true, level: true, stallGuard: MOTION.stallGuardMs, fovWithRotation: true } : {}),
    onDone() { glide = false; applyConstraints('eye'); setShadowFocus(V(seat.x, seat.floorY ?? seat.y, seat.z)); controls.enabled = true; shadowDirty = true; requestRender(); } });
  requestRender();
}
/* ?cam=fast: a tap / click / wheel on the 3D view stops the flight where it is (the orbit pivot is put straight ahead, the limits are widened around the current pose
   so nothing is clamped or snapped); the UI buttons and Escape redirect it through go(). The input that stopped the flight is not also a pick. */
let flightEnd = null, braking = null, brakeAt = 0;      // ?cam=fast: camera key of a stop that is still decelerating
function stopFlight() {
  if (braking) { if (performance.now() - brakeAt > 80) { director.cancel(); finishStop(braking); } return true; }      // a second tap while braking stops right now (pointerdown + touchstart of ONE touch are ignored)
  const key = travel?.to ?? (glide ? 'eye' : null);
  if (!key || !director.active || introRunning) return false;
  const speed = director.speed, forward = camera.getWorldDirection(V()), distance = key === 'eye' ? 0.3 : THREE.MathUtils.clamp(camera.position.distanceTo(controls.target), 30, 430);
  travel = null; glide = false; fadePlan = null;
  if (speed < 0.5) { director.cancel(); controls.target.copy(camera.position).addScaledVector(forward, distance); finishStop(key); return true; }
  // brake: a short flight along the current direction of travel, entered at the current speed (the director keeps the velocity continuous) and ending at rest,
  // with the view levelled (no roll) and the orbit pivot straight ahead; it never runs past the destination
  const end = camera.position.clone().addScaledVector(director.velocity.clone().normalize(), Math.min(speed * 0.12, 0.4 * camera.position.distanceTo(flightEnd)));
  const aim = end.clone().addScaledVector(forward, distance);
  braking = key; brakeAt = performance.now();
  director.fly({ position: end, target: aim, aim, duration: 0.22, easing: ease.outCubic, minDuration: 0.1, carry: 0, onDone() { finishStop(key); } });
  return true;
}
function finishStop(key) {
  braking = null; travel = null; glide = false;
  const forward = camera.getWorldDirection(V()), distance = key === 'eye' ? 0.3 : THREE.MathUtils.clamp(camera.position.distanceTo(controls.target), 30, 430);
  controls.target.copy(camera.position).addScaledVector(forward, distance);
  if (key === 'explore') { lod = 'OVERVIEW'; setSeatLOD(lod, profile); updateContextVisibility(); }
  applyConstraints(key);
  const offset = camera.position.clone().sub(controls.target), r = offset.length(), polar = Math.acos(THREE.MathUtils.clamp(offset.y / r, -1, 1));
  controls.minDistance = Math.min(controls.minDistance, r); controls.maxDistance = Math.max(controls.maxDistance, r);
  controls.minPolarAngle = Math.min(controls.minPolarAngle, polar); controls.maxPolarAngle = Math.max(controls.maxPolarAngle, polar);
  if (key === 'eye') setShadowFocus(V(previewSeat.x, previewSeat.floorY ?? previewSeat.y, previewSeat.z));
  controls.enabled = true; shadowDirty = true; requestRender();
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
    Object.assign(controls, { enableZoom: true, minDistance: 70, maxDistance: 470, minPolarAngle: 0, maxPolarAngle: Math.PI * 0.42, rotateSpeed: 0.7 });   // V7: no near-horizontal views or far orbits onto the unmodelled edge of the scene
  }
  camera.near = key === 'eye' ? 0.08 : 0.5; camera.updateProjectionMatrix();
}

/* ───────────────────────── fades (roof / facade / context) ───────────────────────── */
/* what the roof / facade finally want at a destination camera key (R3 motion profiles drive the fades over the flight progress towards these) */
function fadeTargetsFor(toKey, fromKey) {
  return { roof: toKey === 'explore' || toKey === 'eye' ? 1 : 0, facade: toKey === 'explore' || toKey === 'eye' ? 1 : 0 };
}
let fadePlan = null;     // R3: { from, to, win } while a motion-profile flight runs; the opacity then follows the flight progress, not an exponential chase of a stepped target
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
    const visible = value > (MOTION ? 0.002 : 0.025);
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
/* V7 environment layers (see docs/V7_ENVIRONMENT_LAYERS.md):
   A  immediate surroundings  ≈ ≤100 m from the stadium edge: detailed buildings, roads, Campo B  (URBAN_BATCH_NEAR / FIELD, loose objects)
   B  mid distance            ≈ 100–330 m (+ far batch): simplified shared-material batches        (URBAN_BATCH_MEDIUM / FAR)
   C  distant backdrop        one impostor mesh from archived OSM footprints, hazed into the fog    (URB_backdrop_impostors)
   Per camera mode: explore A+B+C · sector overview A+B · sector focus / drawer A · seat preview none (the ground stays: the camera is inside the bowl). */
const ENV_LAYERS = { explore: 'ABC', overview: 'AB', focus: 'A', drawer: 'A', eye: '' };
const layerOf = name => (name.includes('BATCH_MEDIUM') || name.includes('BATCH_FAR') ? 'B' : 'A');
let backdrop = null, pilotLod = null;
function updateContextVisibility() {
  const on = ENV_LAYERS[camKey()] ?? 'ABC';
  for (const object of urbanMeshes) {
    if (object.name.includes('URB_terrain')) { object.visible = true; continue; }       // the ground never disappears
    const layer = layerOf(object.name);
    object.visible = on.includes(layer) && !(profile === 'LOW' && object.name.includes('BATCH_FAR')) && !object.userData.lodOff && !object.userData.hold;
  }
  if (backdrop) { backdrop.userData.wanted = on.includes('C') && profile !== 'LOW'; updateContextTint(); }
}
function prepareBackdrop(mesh) {                            // layer C: matte, unlit by shadows, melts into the haze with distance, fades out with the context dim
  backdrop = mesh; mesh.castShadow = mesh.receiveShadow = false; mesh.frustumCulled = true; mesh.renderOrder = -1;
  const material = mesh.material = mesh.material.clone();
  material.fog = true; material.roughness = 1; material.metalness = 0; material.envMapIntensity = 0.5; material.transparent = false;
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', `#include <fog_fragment>
      #ifdef USE_FOG
        gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, smoothstep( 300.0, 800.0, vFogDepth ) * 0.78 );
      #endif`);
  };
  material.customProgramCacheKey = () => 'iacovone-backdrop-v7';
  mesh.userData.wanted = true;
}
const hazeColor = new THREE.Color();
function updateContextTint() {
  if (backdrop) {                                      // layer C leaves smoothly while the camera flies away from the explore view
    const opacity = backdrop.userData.wanted ? THREE.MathUtils.clamp(1 - ctxDim * 2.2, 0, 1) : 0;
    backdrop.material.opacity = opacity; backdrop.material.transparent = opacity < 0.999; backdrop.material.depthWrite = true; backdrop.visible = opacity > 0.01;
  }
  if (!ctxMaterials.length) return;
  sky.horizonColor(hazeColor);
  for (const entry of ctxMaterials) entry.material.color.copy(entry.base).lerp(hazeColor, Math.max(ctxDim * 0.7, (entry.reveal ?? 0) * 0.85));      // R3: .reveal = fade-in of a secondary part (1 hidden in the haze -> 0)
}

const fadeCut = document.createElement('div'); fadeCut.className = 'fade-cut'; viewport.after(fadeCut);
/* Canvas picking. A tap on the model chooses a sector (overview) or a seat (focus / seat-map camera); the UI decides what that means. */
controls.addEventListener('start', () => { autoRotateUntil = 0; host.hideHint(); });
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
  if (seat && (key === 'focus' || key === 'drawer')) { host.pickSeat(seat, key); return; }
  if (key === 'drawer') return;
  const rowHit = raycaster.intersectObjects(rowTargets, false)[0];
  if (rowHit) host.pickSector(sideFromPoint(rowHit.point));
});
if (CAM_FAST) for (const name of ['pointerdown', 'wheel', 'touchstart']) renderer.domElement.addEventListener(name, () => { if (stopFlight()) { pointerDown.x = pointerDown.y = 1e9; } }, { passive: true });      // registered after the pick handlers: the stopping tap is not a pick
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
  if (lastFrame !== null && t0 - lastFrame < 200 && !document.hidden) { pushLimited(frameIntervals, t0 - lastFrame); governor?.observe(t0 - lastFrame); if (introRunning) introIntervals.push(t0 - lastFrame); }
  lastFrame = t0;
  let active = director.update(now);
  const flying = director.active;
  if (Math.abs(tod - todTarget) > 0.002) { tod += Math.sign(todTarget - tod) * Math.min(Math.abs(todTarget - tod), dt / 1.4); applyTod(); active = true; }
  else if (tod !== todTarget) { tod = todTarget; applyTod(); }
  const { roofTarget, facadeTarget } = fadeTargets(), k = 1 - Math.exp(-dt * (reduced ? 60 : 6));
  if (fadePlan && travel && director.active) {     // R3 motion profiles: the shell fades over the flight progress (smootherstep window), finished by the landing
    const u = director.progress, { from, to, win } = fadePlan;
    roofOpacity = fadeAt(from.roof, to.roof, win.roof, u); facadeOpacity = fadeAt(from.facade, to.facade, win.facade, u); ctxDim = fadeAt(from.ctx, to.ctx, win.ctx, u); updateContextTint();
  } else {
    roofOpacity += (roofTarget - roofOpacity) * k; facadeOpacity += (facadeTarget - facadeOpacity) * k; ctxDim += (ctxDimTarget - ctxDim) * k;
    if (Math.abs(roofOpacity - roofTarget) < 0.004) roofOpacity = roofTarget;
    if (Math.abs(facadeOpacity - facadeTarget) < 0.004) facadeOpacity = facadeTarget;
    if (Math.abs(ctxDim - ctxDimTarget) < 0.004) ctxDim = ctxDimTarget; else updateContextTint();
    if (roofOpacity !== roofTarget || facadeOpacity !== facadeTarget || ctxDim !== ctxDimTarget) active = true;
  }
  setOpacity(roof, roofOpacity); setOpacity(facade, facadeOpacity); for (const sign of signs) sign.setOpacity(facadeOpacity);
  controls.autoRotate = step === 'explore' && !reduced && now < autoRotateUntil && !director.active;
  if (controls.autoRotate) active = true;
  if (!flying) controls.update();            // the director is the only controller while a flight runs
  if (stepViewOffset(dt)) active = true;
  if (stepReveal(dt)) active = true;      // R3: secondary parts fading in
  sky.mesh.position.copy(camera.position);
  if (pilotLod?.update(camera.position)) updateContextVisibility();      // V9: building pilot LOD (hysteresis inside)
  host.onFrame({ camera, width: viewport.clientWidth, height: viewport.clientHeight, key: camKey() });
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
  if (!governor) return;
  const change = governor.evaluate({ now: performance.now(), busy: director.active || document.hidden || Math.abs(tod - todTarget) > 0.002 });
  if (!change) return;
  if (change.profile !== profile) applyProfile();                          // shadows, seat detail, DPR ceiling follow the new profile
  dpr = change.dpr; renderer.setPixelRatio(dpr);
  shadowDirty = true; requestRender();
}

/* ───────────────────────── intro ───────────────────────── */
let introStarted = false, introRunning = false, introT0 = 0, introIntervals = [], introReport = null, introPlanned = null;
function introSkip() { if (!introDone) { introDone = true; host.hideIntro(); } if (introRunning) endIntro(true); }
function skipIntro() { if (loaded) { director.cancel(); const hero = heroShot(); camera.position.copy(hero.position); controls.target.copy(hero.target); camera.fov = hero.fov; camera.updateProjectionMatrix(); finishIntro(true); } }
const INTRO_INPUTS = ['pointerdown', 'wheel', 'touchstart'];
/* The user can stop the sequence at once by touching, dragging or scrolling the 3D view (UI buttons use go(), which blends into its own flight). */
function interruptIntro() {
  if (!introRunning) return;
  // keep the camera exactly where it is: the orbit pivot becomes the point straight ahead at the current distance to the target
  const distance = Math.max(80, camera.position.distanceTo(controls.target));
  controls.target.copy(camera.position).addScaledVector(camera.getWorldDirection(V()), distance);
  director.cancel(); finishIntro(true);
}
function endIntro(interrupted) {
  if (!introRunning) return;
  introRunning = false;
  for (const name of INTRO_INPUTS) renderer.domElement.removeEventListener(name, interruptIntro);
  const iv = introIntervals.filter(v => v < 200);
  introReport = { interrupted, durationMs: Math.round(performance.now() - introT0), plannedMs: Math.round((introPlanned?.duration ?? 0) * 1000), frames: iv.length,
    p50: percentile(iv, 0.5), p95: percentile(iv, 0.95), p99: percentile(iv, 0.99), max: iv.length ? Math.max(...iv) : null, arc: portrait() ? 'phone' : 'desktop' };
  for (const key of ['p50', 'p95', 'p99', 'max']) if (introReport[key] != null) introReport[key] = +introReport[key].toFixed(2);
}
async function maybeFinishIntro() {
  if (introStarted || !loaded || renderedFrames < 3) return;
  introStarted = true;
  try { await document.fonts.ready; } catch { /* fonts optional */ }
  const hero = heroShot();
  if (params.get('intro') === '0' || reduced) { director.cancel(); camera.position.copy(hero.position); controls.target.copy(hero.target); camera.fov = hero.fov; camera.updateProjectionMatrix(); finishIntro(true); return; }
  const plan = introPlan(); introPlanned = plan;
  // Warm-up behind the institutional loader: draw the start, middle and end poses once, so textures, programs and buffers are on the GPU before anything moves.
  for (const shot of [plan.end, ...plan.via, plan.start]) { camera.position.copy(shot.position); controls.target.copy(shot.target); camera.fov = shot.fov; camera.updateProjectionMatrix(); camera.lookAt(shot.target);
    if (pilotLod?.update(camera.position)) updateContextVisibility();      // building LODs of that pose are selected and drawn now, not on the first moving frame
    renderer.render(scene, camera); }
  camera.lookAt(plan.start.target);                                      // the take-off orientation must be the start framing (the old intro kept the hero orientation)
  host.hideIntro(); introDone = true;
  controls.enabled = false; introRunning = true; introT0 = performance.now(); introIntervals = []; lastFrame = null;
  for (const name of INTRO_INPUTS) renderer.domElement.addEventListener(name, interruptIntro, { passive: true });
  director.fly({ position: plan.end.position, target: plan.end.target, fov: plan.end.fov, duration: plan.duration, easing: ease.reveal, lead: 0.1,
    via: plan.via.map(shot => shot.position), targetVia: plan.via.map(shot => shot.target), subject: plan.via[0].target, frame: 0.6,
    onUpdate() { if (camera.position.y < CAMERA_FLOOR) camera.position.y = CAMERA_FLOOR; },
    onDone() { finishIntro(false); } });
  requestRender();
}
function finishIntro(skipped) {
  introDone = true; introStarted = true; host.hideIntro();
  endIntro(skipped);
  controls.enabled = true; applyConstraints('explore');
  autoRotateUntil = 0;                                                   // V9: no auto-rotation after the intro: the camera rests and the render loop idles (render on demand)
  setTimeout(host.hideHint, 9000);
  requestRender();
}

/* ───────────────────────── model ───────────────────────── */
const maxAniso = () => Math.min(8, renderer.capabilities.getMaxAnisotropy());

let expandedMaps = null, cladMaps = null;
/* V10 material pilot: ?clad=A|B|C swaps the facade skin (and the roof panels) for the solid-silver variants of cladding-v10.js; absent = V9 look unchanged. */
const CLAD_VARIANT = (() => { const v = CFG.clad?.toUpperCase(); return CLAD.variants.includes(v) ? v : null; })();
function onModel(gltf) {
  loadedAt = performance.now(); stadium = gltf.scene; scene.add(stadium);
  const seen = new Set(), textures = new Set();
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
    }
    const category = categoryOf(object), channel = channelOfCategory(category);
    if (channel === 'roof') {
      object.material = object.material.clone(); object.material.side = THREE.DoubleSide;
      if (object.name === 'ROOF_V51_panels' || object.name === 'ROOF_V10_membrane') {          // as-built drone photo (TSPORT, Aug 2026): pale blue-silver standing-seam roof, not the dark grey of the executive renders
        // normalMap off: its tangent frame made the whole roof shade as if facing away from the sun (read as navy since V5.1)
        Object.assign(object.material, { map: null, normalMap: null, roughnessMap: null, metalnessMap: null, roughness: 0.55, envMapIntensity: 0.5 });
        object.material.color.set(0xc4ced8); object.userData.dayMetalness = 0.25;
      }
      if ((object.name === 'ROOF_V51_panels' || object.name === 'ROOF_V10_membrane') && CLAD_VARIANT) { applyRoofSeams(object.material, CLAD_VARIANT); object.userData.dayMetalness = 0.4; }
      if (object.name === 'ROOF_V51_ribs') object.material.color.set(0x5a6167);   // seam lines were lighter than the panels and read as a CAD wireframe
      if (object.material.metalnessMap) object.userData.dayMetalness = 0.95;   // PBR steel (V6): metalness comes from the ORM map, the factor only attenuates it
      object.userData.dayColor = object.material.color.clone(); roof.push(object); object.castShadow = true;
    }
    if (object.name.startsWith('FACADE_')) {          // only the cladding skin fades; plinth, glazing and reveal are structure of the ground floor and stay (V6 visibility matrix)
      object.material = object.material.clone(); object.material.side = THREE.DoubleSide; (channel === 'skin' ? facade : envelopeBase).push(object); object.castShadow = V10_SKIN.test(object.name);
      if (object.name === 'FACADE_V10_skin') {          // continuous skin of the architectural sample: keeps its own tile UVs (no re-projection), material treatment only
        if (CLAD_VARIANT) applyCladding(object.material, CLAD_VARIANT, cladMaps ??= createCladdingMaps(CLAD_VARIANT, renderer), { ownUV: true });
        else object.material.color.set(0xdfe3e6);
      }
      if (object.name === 'FACADE_V51_panels') {
        if (CLAD_VARIANT) { projectCladdingUVs(object.geometry); applyCladding(object.material, CLAD_VARIANT, cladMaps ??= createCladdingMaps(CLAD_VARIANT, renderer)); }
        else { projectFacadeUVs(object.geometry); applyExpandedMetal(object.material, expandedMaps ??= createExpandedMetalMaps(renderer)); }
      }
    }
    if (['STRUCTURE', 'GRANDSTANDS', 'FOUNDATION'].includes(category) && !object.name.startsWith(('LIGHT_')) && !object.name.startsWith('FACADE_')) applyVertexAO(object);   // V7 baked AO (stage11)
    if (object.name.startsWith('ARCH_') || object.name.startsWith('BASE_V51') || object.name.startsWith('STRUCT_') || object.name.startsWith('FOUND_')) { object.castShadow = true; object.receiveShadow = true; }
    if (object.name.startsWith('ENV_') || object.name.startsWith('PITCH_') || object.name.includes('_ROW_')) object.receiveShadow = true;
  });
  textures.forEach(texture => { texture.anisotropy = maxAniso(); });
  if (!CFG.recoveryPlan.pmrem) for (const material of seen) if ('metalness' in material) material.metalness = capMetal(material.metalness);      // R3 recovery 2
  collision = [];
  stadium.traverse(object => { if (object.isMesh && (object.name.startsWith('ARCH_') || object.name.includes('_ROW_'))) collision.push(object); });

  const batch = batchStatic(stadium, scene);
  rowTargets = batch.rowTargets;
  batch.batched.forEach(mesh => { if (mesh.name.includes('mowing')) mesh.receiveShadow = true; });
  instanceColumns(stadium, scene);
  const replacedSigns = removeLegacySigns();
  adoptUrban(stadium);      // R3: the urban step is a function of a root: the core calls it on itself, every secondary part calls it on its own scene
  mountSigns(replacedSigns);
  addStadiumDetails();
  INT_V10?.tuneModel(stadium);
  SB_V10?.createScoreboard({ stadium, getTod: () => tod, requestRender });      // R2: scoreboard CanvasTexture (?sb=v10), see scoreboard-v10.js
  seats = createSeatRenderer(scene);
  INT_V10?.widenSeats(seats);
  terraces = createTerraces(scene);
  collision.push(...terraces.group.children.filter(child => child.name.startsWith('TERRACE_') && !child.name.includes('rails')));
  setSeatLOD(lod, profile);
  updateContextVisibility(); applyTod(); snapFades(); applyConstraints('explore');
  if (ENV_V10_MODULE) { envV10 = ENV_V10_MODULE.createEnvironmentV10({ scene, renderer, sun, hemi, sunOffset, refreshShadow: () => setShadowFocus(), deferVegetation: assetState.mode === 'progressive' }); applyTod(); }
  diag.mark('prewarmStart'); prewarmInteriors(); diag.mark('prewarmEnd');
  const hero = heroShot(); camera.position.copy(hero.position); controls.target.copy(hero.target); camera.fov = hero.fov; camera.updateProjectionMatrix();
  loaded = true; diag.mark('sceneLoaded'); host.onLoaded({ seats: seats.seats }); updateViewOffset(); requestRender();
}
function adoptUrban(root) {
  const urbanPolicy = createUrbanPolicy(stadium);      // hull + building entities always from the whole stadium graph (the part root is attached to it before this runs)
  let leafMaterial = null;
  root.traverse(object => { if (object.isMesh && isCrown(object)) { leafMaterial ??= Object.assign(object.material.clone(), { vertexColors: true, metalness: 0, roughness: 0.88, map: null, normalMap: null, roughnessMap: null, metalnessMap: null, aoMap: null }); leafMaterial.color.set(0xffffff); object.material = leafMaterial; } });
  const urban = batchUrban(root, scene, { decide: urbanPolicy.decide, replace: object => (isCrown(object) ? crownFor(object) : null) });
  { const before = window.__urban, zones = { ...(before?.zones ?? { A: 0, B: 0, C: 0 }) }; for (const k of Object.keys(urbanPolicy.report.zones)) zones[k] = (zones[k] ?? 0) + urbanPolicy.report.zones[k]; window.__urban = { report: urbanPolicy.report, dropped: (before?.dropped ?? 0) + urban.dropped.length, zones }; }      // R3: accumulates over the core and every secondary part
  const mine = [...urban.batches, ...urban.remaining]; urbanMeshes.push(...mine);
  { const levels = createPilotLod(root); if (!pilotLod || levels.pilots.size) pilotLod = levels; }
  const impostors = root.getObjectByName('URB_backdrop_impostors'); if (impostors) prepareBackdrop(impostors);
  const baseColors = new Map();
  for (const object of mine) {
    const material = Array.isArray(object.material) ? object.material[0] : object.material;
    if (material && !baseColors.has(material)) baseColors.set(material, material.color.clone());
  }
  const entries = [...baseColors].map(([material, base]) => ({ material, base })); ctxMaterials.push(...entries);
  for (const entry of entries) if (['URB_ground', 'URB_walk', 'URB_parking', 'URB_field', 'URB_asphalt'].includes(entry.material.name)) softenDistantDetail(entry.material);
  root.traverse(object => {   // paving and asphalt are matte: the roughness of the ORM maps is below 0.6 and turned the floodlights into a hot spot on the forecourt at night
    if (!object.isMesh) return;
    for (const m of Array.isArray(object.material) ? object.material : [object.material]) if (['URB_ground', 'URB_walk', 'URB_parking', 'URB_asphalt', 'M_Asphalt.001'].includes(m?.name)) { m.roughnessMap = null; m.roughness = 0.93; if (m.name === 'M_Asphalt.001') softenDistantDetail(m); }
  });
  return { objects: mine, entries };
}
/* R3 ASSET — secondary GLB parts (ground, context): adopted only when the scene is idle (progressive-v10.js asks isSceneBusy()), never during a flight, an intro or while the user orbits.
   Sequence: attach to the stadium graph (hidden) -> same urban/materials treatment as the core -> V10 environment grade + night windows -> compile the new programs (compileAsync, off the render path)
   -> upload the textures in small idle slices -> show and fade in (material colour toward the haze: no opacity, no transparent toggle, so no shader recompile while the camera moves). */
let lastInteractionAt = -1e9, interacting = false;
controls.addEventListener('start', () => { interacting = true; }); controls.addEventListener('end', () => { interacting = false; lastInteractionAt = performance.now(); });
const isSceneBusy = () => director.active || introRunning || interacting || performance.now() - lastInteractionAt < 700 || renderedFrames < 4;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const whenQuiet = async () => { while (isSceneBusy()) await sleep(250); };
const materialsOf = object => (Array.isArray(object.material) ? object.material : [object.material]).filter(Boolean);
const TEXTURE_SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'];
async function adoptSecondary(gltf, part) {
  const root = gltf.scene, tick = name => { assetState.timings[`${part.name}_${name}`] = Math.round(performance.now()); };
  root.name = `PART_${part.name}`; root.visible = false; tick('parsed');
  const textures = new Set(), materials = new Set();
  root.traverse(object => {
    if (object.isLight) { object.visible = false; return; }
    if (!object.isMesh) return;
    if (object.name.startsWith('ENV_') || object.name.startsWith('PITCH_')) object.receiveShadow = true;
    for (const material of materialsOf(object)) { materials.add(material); for (const key of TEXTURE_SLOTS) if (material[key]) textures.add(material[key]); }
  });
  textures.forEach(texture => { texture.anisotropy = maxAniso(); });
  stadium.add(root);
  const { objects, entries } = adoptUrban(root);
  for (const object of objects) { object.userData.hold = true; object.visible = false; }      // batches live in `scene`, not under the hidden root: held out of the frame (updateContextVisibility honours .hold) until compiled
  sky.horizonColor(hazeColor); for (const entry of entries) entry.reveal = 1;                     // born in the haze
  envV10?.adopt?.(root); envV10?.lighting?.atm?.adoptFades?.(root); envV10?.lighting?.night?.adopt?.(root);      // same order as at creation: grade, then the atmosphere fade retune (outermost), then the night windows
  applyTod(); tick('adopted');
  try {
    await Promise.race([Promise.all([...new Set([...objects, ...root.children])].map(object => renderer.compileAsync(object, camera, scene))), sleep(4000)]);      // programs for the new materials, compiled in parallel by the driver
  } catch (error) { console.warn('secondary compile skipped', part.name, error); }
  tick('compiled');
  let budget = performance.now();
  for (const texture of textures) {                                      // GPU upload, a few textures per idle slice
    if (!texture.image) continue;
    try { renderer.initTexture?.(texture); } catch { /* the first draw uploads it */ }
    if (performance.now() - budget > 6) { await new Promise(resolve => (globalThis.requestIdleCallback ? requestIdleCallback(resolve, { timeout: 200 }) : setTimeout(resolve, 16))); budget = performance.now(); }
  }
  tick('uploaded');
  await whenQuiet();
  const known = new Set(ctxMaterials.map(entry => entry.material));
  revealing.push(...entries);
  for (const material of materials) if (!known.has(material) && material.color) { const entry = { material, base: material.color.clone(), reveal: 1, own: true }; entry.material.color.copy(entry.base).lerp(hazeColor, 0.85); revealing.push(entry); }
  for (const object of objects) object.userData.hold = false;
  root.visible = true; updateContextVisibility(); updateContextTint(); tick('shown'); requestRender();
}
/** advances the fade-in of the secondary parts; true while anything is still revealing (the render loop must keep drawing) */
function stepReveal(dt) {
  if (!revealing.length) return false;
  const step = dt / (reduced ? 0.05 : 1.4); sky.horizonColor(hazeColor);
  for (const entry of revealing) {
    entry.t = Math.max(0, (entry.t ?? 1) - step); entry.reveal = entry.t * entry.t * (3 - 2 * entry.t);
    if (entry.own) entry.material.color.copy(entry.base).lerp(hazeColor, entry.reveal * 0.85);
  }
  updateContextTint();
  revealing = revealing.filter(entry => entry.t > 0);
  if (!revealing.length) updateContextTint();
  return true;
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
  // R2 (PERF_R2 B/C): draw the night and an intermediate state once, and compile the no-sun-shadow variant, so neither the first day→night switch
  // nor the governor's step down to LOW stalls (measured: ~110 ms first switch, 0.4–9 s when LOW recompiled ~27 programs).
  const savedTod = tod; for (const t of [1, 0.3]) { tod = t; applyTod(); try { renderer.render(scene, camera); } catch (error) { console.warn('night warm-up skipped', error); } } tod = savedTod; applyTod();
  if (sun.castShadow) { sun.castShadow = false; try { renderer.compile(scene, camera); } catch (error) { console.warn('no-shadow prewarm skipped', error); } sun.castShadow = true; }
  setSeatLOD('OVERVIEW', profile);
}
/* V7 pitch: the Blender atlas carries everything the eye reads from afar. Close up, a tiled blade-detail layer (ambientCG Grass005, CC0) modulates the
   colour and tilts the normal in world space; it fades out between 12 and 60 m, so there is no tiling, no moiré and no cost at distance. */
let pitchDetail = null;
function patchPitch(material) {
  if (!pitchDetail) {
    const loader = new THREE.TextureLoader();
    pitchDetail = { color: loader.load(assetUrl('textures/grass_detail_color.jpg', BASE), requestRender), normal: loader.load(assetUrl('textures/grass_detail_normal.jpg', BASE), requestRender) };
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
/* Baked ground tiles repeat across 2 km and moiré at mid distance: fade their detail into
   the tile's own average colour (a high mip bias) as the surface gets farther away. */
function softenDistantDetail(material) {
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      float adHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float adNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(adHash(i), adHash(i + vec2(1.0, 0.0)), f.x), mix(adHash(i + vec2(0.0, 1.0)), adHash(i + vec2(1.0, 1.0)), f.x), f.y); }`)
      .replace('#include <map_fragment>', `
      #ifdef USE_MAP
        // V7 anti-tiling: a second sample at another scale and rotation is blended in by a low-frequency noise, so a 3 m tile never reads as a grid
        vec4 sampledDiffuseColor = texture2D( map, vMapUv );
        vec4 sampledDiffuseB = texture2D( map, mat2( 0.8, -0.6, 0.6, 0.8 ) * vMapUv * 0.37 + 0.173 );
        sampledDiffuseColor = mix( sampledDiffuseColor, sampledDiffuseB, smoothstep( 0.35, 0.65, adNoise( vMapUv * 0.045 ) ) * 0.6 );
        vec3 tileAverage = texture2D( map, vMapUv, 12.0 ).rgb;
        sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb, tileAverage, smoothstep( 120.0, 520.0, length( vViewPosition ) ) * 0.75 );
        // V7 macro variation: patches of wear, damp and repair at 15-60 m scale keep a large surface from reading as one flat tint at any distance
        float macroN = adNoise( vMapUv * 0.09 + 7.3 ) * 0.6 + adNoise( vMapUv * 0.33 + 1.7 ) * 0.4;
        sampledDiffuseColor.rgb *= 0.80 + 0.40 * macroN;
        diffuseColor *= sampledDiffuseColor;
      #endif`)
      // The ground is a finite 1.8 km square: dissolve it into the horizon colour before its edge so the scene never shows a border.
      .replace('#include <fog_fragment>', `#include <fog_fragment>
      #ifdef USE_FOG
        gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, smoothstep( 420.0, 900.0, vFogDepth ) );
      #endif`);
  };
  material.customProgramCacheKey = () => 'soften-distant-detail-v4';
  material.needsUpdate = true;
}
/* ───────────────────────── diagnostics (hidden by default) ───────────────────────── */
const debugPanel = $('#debug-panel'), debugText = $('#debug-metrics');
debugPanel.hidden = params.get('debug') !== '1';
function diagnostics() {
  const intervals = frameIntervals.filter(v => v < 200);
  return { frames: renderedFrames, step, profile, dpr, drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
    geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, fps: intervals.length ? 1000 / mean(intervals) : null,
    p95: percentile(intervals, 0.95), cpuMs: percentile(cpuTimes, 0.5), glbLoadMs: loadedAt === null ? null : loadedAt - started,
    seatInstances: seats?.seats.length ?? 0, seatDetail: seats?.detail, seatLevels: seats?.levelCounts ?? null, tod, hidden: document.hidden, renderer: rendererReport, quality: { choice: qualityChoice, auto: governor ? governor.log.slice(-8) : null } };
}
/* V9: one JSON report of what this device really did (copied to the clipboard on request, never sent anywhere). */
const longTasks = [];
try { new PerformanceObserver(list => { for (const e of list.getEntries()) { longTasks.push({ at: Math.round(e.startTime), ms: Math.round(e.duration) }); if (longTasks.length > 60) longTasks.shift(); } }).observe({ entryTypes: ['longtask'] }); } catch { /* not supported */ }
function perfReport() {
  const d = diagnostics(), iv = frameIntervals.filter(v => v < 200), mem = performance.memory;
  const fixed = v => (v == null ? null : +Number(v).toFixed(2));
  return { schema: 'iacovone-debug-report/1', generatedAt: new Date().toISOString(), page: location.origin + location.pathname,
    device: { ...parseUA(navigator.userAgent, { maxTouchPoints: navigator.maxTouchPoints, platform: navigator.platform }), viewport: [innerWidth, innerHeight], devicePixelRatio, deviceMemory: navigator.deviceMemory ?? null, hardwareConcurrency: navigator.hardwareConcurrency ?? null, coarsePointer: matchMedia('(pointer: coarse)').matches, reducedMotion: reduced },
    renderer: rendererReport, quality: { choice: qualityChoice, profile: d.profile, dpr: d.dpr, governorLog: governor ? governor.log.slice(-12) : null },
    frame: { samples: iv.length, p50: fixed(percentile(iv, 0.5)), p95: fixed(percentile(iv, 0.95)), p99: fixed(percentile(iv, 0.99)), fps: fixed(d.fps), cpuP50: fixed(d.cpuMs) },
    scene: { step, camera: camKey(), drawCalls: d.drawCalls, triangles: d.triangles, geometries: d.geometries, textures: d.textures, programs: renderer.info.programs?.length ?? null, seatInstances: d.seatInstances, seatDetail: d.seatDetail, seatLevels: d.seatLevels, pilotLod: pilotLod?.currentLevels() ?? {} },
    memory: mem ? { usedJSHeapMB: fixed(mem.usedJSHeapSize / 1048576), totalJSHeapMB: fixed(mem.totalJSHeapSize / 1048576) } : null,
    loading: { glbLoadMs: d.glbLoadMs }, intro: introReport, longTasks: longTasks.slice(-20), note: 'Measured on the device that produced it. Not sent anywhere: copied to the clipboard only.' };
}
if (!debugPanel.hidden && !$('#debug-copy')) {      // R3: main-premium mounts the report button first (it must also exist in 2D mode); this is the fallback
  const copy = document.createElement('button'); copy.type = 'button'; copy.textContent = 'Copia report JSON'; copy.id = 'debug-copy';
  copy.style.cssText = 'margin-top:8px;pointer-events:auto;font:600 11px ui-monospace,monospace;padding:6px 9px;border-radius:5px;border:1px solid #6d8a99;background:#12303d;color:#e6f2f6;cursor:pointer';
  copy.addEventListener('click', async () => {
    const text = JSON.stringify(diagReport(perfReport()), null, 2);
    try { await navigator.clipboard.writeText(text); copy.textContent = 'Copiato ✓'; }
    catch { const ta = document.createElement('textarea'); ta.value = text; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); copy.textContent = 'Copiato ✓'; }
    setTimeout(() => { copy.textContent = 'Copia report JSON'; }, 2200);
  });
  debugPanel.append(copy); debugPanel.setAttribute('aria-hidden', 'false');
}
function publishDebug() {
  const d = diagnostics(), f = x => (x == null ? '—' : Number(x).toFixed(1)), mem = performance.memory;
  const iv = frameIntervals.filter(v => v < 200), gpu = (rendererReport.gpu ?? '').replace(/^ANGLE \((.*)\)$/, '$1');
  // V9: everything a phone test needs on one screen. Memory is shown only where the browser exposes it (Chrome/Android: JS heap; iOS Safari does not).
  debugText.textContent = `${rendererReport.backend} (${rendererReport.active}) · richiesto ${rendererReport.requested}\n${gpu.length > 44 ? `${gpu.slice(0, 43)}…` : gpu || 'GPU n/d'}\n`
    + `fps ${f(d.fps)} · frame p50 ${f(percentile(iv, 0.5))} / p95 ${f(d.p95)} ms\n`
    + `draw ${d.drawCalls} · tri ${d.triangles.toLocaleString('it-IT')} · cpu ${f(d.cpuMs)} ms\n`
    + `dpr ${d.dpr} · ${d.profile} · ${d.step} · geo ${d.geometries} · tex ${d.textures}\n`
    + `memoria JS ${mem ? `${f(mem.usedJSHeapSize / 1048576)} MB` : 'n/d (non esposta dal browser)'}`;
}
if (!debugPanel.hidden) setInterval(() => { if (!document.hidden && loaded) publishDebug(); }, 1000);          // render on demand: the panel must also update while the scene rests

/* Test/benchmark hook. GPU time is measured with a synchronous read-back, so it
   does not depend on requestAnimationFrame (throttled in hidden/occluded panes). */
const api = {
  scene, THREE, camera, controls, renderer, director, seats: () => seats, go, state: () => ({ step, sectorFocus, view: seatsView, seat: previewSeat?.id ?? null, loaded, tod, introDone, travelling: director.active, motion: MOTION?.name ?? (CAM_FAST ? 'fast' : 'v9'), roofOpacity, facadeOpacity, ctxDim, camera: camera.position.toArray().map(v => +v.toFixed(1)), fov: camera.fov, intro: introRunning }),
  assets: assetState, cancelSecondary: () => progressive?.cancel(),      // R3 ASSET: { mode, core, secondary[], failed[], timings, complete }
  diagnostics, report: perfReport, snap: snapFades, finishIntro: () => { introSkip(); finishIntro(true); },
  setTod(t) { todTarget = tod = t; applyTod(); requestRender(); },
  setTodTarget(t) { todTarget = t; requestRender(); },
  envSwap: ENV_SWAP, skipIntro, introPlan, introReport: () => introReport, interruptIntro,
  pilotLevels: () => pilotLod?.currentLevels() ?? {},
  /* R3 PERF test hook: switch the graphics profile at run time with the same path the governor uses (applyProfile), so profile changes can be measured. */
  setProfile(name) { if (!['LOW', 'MEDIUM', 'HIGH', 'ULTRA'].includes(name)) return profile; if (governor) { governor.profile = name; governor.dprMax = Math.min(devicePixelRatio, { LOW: 1, MEDIUM: 1.5, HIGH: 2, ULTRA: 2.5 }[name]); governor.dpr = governor.dprMax; } else qualityChoice = name; applyProfile(); return profile; },
  switchPreviewSeat,
  updateViewOffset,
  /* the UI owns the commercial selection; this only mirrors it in the model (beams, rings and markers stay off inside the seat view) */
  setSelection(list) { if (!seats) return; seats.setSelection(list); seats.setSelectionVisible(camKey() !== 'eye'); requestRender(); },
  camKey: () => camKey(),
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
  /* R3: deterministic kinematics of a planned flight (no rendering, no wall clock): a throw-away director on a copy of the camera, a synthetic clock at `hz`.
     Returns per-step position, orientation, target, fov. Same plan() and same director arguments as go(). */
  kin(fromKey, toKey, { sector = 'west', seat = null, hz = 240 } = {}) {
    const seatObj = seat ?? previewSeat ?? host.representative(sector), flight = plan(fromKey, toKey, { sector, seat: seatObj });
    const cam = camera.clone(), ctl = { target: controls.target.clone() }; let t = 0;
    const d = createDirector({ camera: cam, controls: ctl, now: () => t });
    d.fly(flightArgs(flight, flight.duration)); const rows = [], dt = 1000 / hz;
    for (let i = 0; i < 20000; i++) { t += dt; const run = d.update(t); rows.push({ t, p: cam.position.toArray(), q: cam.quaternion.toArray(), tg: ctl.target.toArray(), fov: cam.fov, prog: d.progress }); if (!run) break; }
    return { from: fromKey, to: toKey, plannedMs: flight.duration * 1000, rows };
  },
  // Sample the planned camera flight and report intersections with stands/concourse geometry.
  checkPath(next, opts = {}) {
    if (!loaded) return null;
    const stepName = next === 'seat' ? 'seats' : next, view = next === 'seat' ? 'preview' : opts.view ?? 'map';
    const sector = opts.sector ?? sectorFocus ?? 'west', seat = opts.seat ?? previewSeat ?? host.representative(sector);
    const fromKey = camKey(), toKey = camKeyOf(stepName, view, stepName === 'explore' ? null : sector);
    const flight = plan(fromKey, toKey, { sector, seat });
    const curve = flight.curve ?? (flight.via.length ? new THREE.CatmullRomCurve3([camera.position.clone(), ...flight.via, flight.shot.position], false, 'centripetal') : new THREE.LineCurve3(camera.position.clone(), flight.shot.position));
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
// R3 ASSET: the manifest of the split model (~1.7 KB) is requested first of all, in parallel with the wasm decoder and the V10 modules; null = single GLB (prog=off, recovery, production without a manifest, missing file)
const manifestUrl = manifestUrlFor(CFG, BASE, import.meta.env), manifestPromise = manifestUrl ? fetchManifest(manifestUrl) : Promise.resolve(null);
await MeshoptDecoder.ready;
// R3: the models and the V10 modules come from the effective configuration (release-config.js): the release build ships the approved ones, ?glb=/?clad=/... only count in dev, LAN preview, ?debug=1 / ?exp=1.
/* a broken experimental module must never take the viewer down to 2D (R2 UX finding): optional modules load inside a try/catch (and the failure is reported by ?debug=1) */
const optionalModule = async (name, load) => { const t0 = performance.now(); try { const m = await load(); diag.asset({ url: name, kind: 'module', ok: true, ms: Math.round(performance.now() - t0) }); return m; } catch (error) { console.warn('optional V10 module skipped', name, error); diag.asset({ url: name, kind: 'module', ok: false, error }); return null; } };
let ENV_V10_MODULE = null, INT_V10 = null, SB_V10 = null;       // V10 environment / interior / scoreboard: loaded IN PARALLEL with the GLB (they used to be awaited one after the other BEFORE the download started)
const v10Modules = Promise.all([
  CFG.env === 'v10' ? optionalModule('environment-v10', () => import('./environment-v10.js')) : null,
  CFG.int === 'v10' ? optionalModule('interior-v10', () => import('./interior-v10.js')) : null,
  CFG.sb === 'v10' ? optionalModule('scoreboard-v10', () => import('./scoreboard-v10.js')) : null,
]).then(([env, int, sb]) => { ENV_V10_MODULE = env; INT_V10 = int; SB_V10 = sb; });
const MODEL_URL = CFG.modelUrl(BASE), modelStart = performance.now(), makeLoader = () => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
function loadSingleModel() {           // the whole model in one file: release without a manifest, prog=off, recovery levels, or a failed core part
  assetState.mode = 'single'; assetState.core.url = MODEL_URL; diag.mark('modelRequested');
  makeLoader().load(MODEL_URL, gltf => {
      diag.asset({ url: MODEL_URL, kind: 'glb', ok: true, ms: Math.round(performance.now() - modelStart) }); diag.mark('modelDownloaded'); assetState.core.downloadedAt = Math.round(performance.now());
      v10Modules.then(() => onModel(gltf)).then(() => { diag.mark('modelReady'); assetState.core.loaded = assetState.complete = true; assetState.core.readyAt = assetState.timings.completeAt = Math.round(performance.now()); }).catch(error => { diag.error('onModel', error?.stack ?? error); host.onError(error, 'onModel'); });
    },
    event => { host.heartbeat?.(event.loaded); if (event.total) host.onProgress(event.loaded / event.total * 0.9); },
    error => { console.error(error); diag.asset({ url: MODEL_URL, kind: 'glb', ok: false, ms: Math.round(performance.now() - modelStart), error }); host.onError(error, 'glb'); });
}
const manifest = await manifestPromise;
if (!manifest) loadSingleModel();
else {
  diag.mark('modelRequested');
  progressive = createProgressiveLoader({
    manifest, baseUrl: manifestUrl, makeLoader, state: assetState, diag, isBusy: isSceneBusy,
    heartbeat: loaded => host.heartbeat?.(loaded), onProgress: fraction => host.onProgress(fraction * 0.9),
    onCore: async gltf => { diag.mark('modelDownloaded'); await v10Modules; onModel(gltf); diag.mark('modelReady'); },
    onPart: adoptSecondary,
    onSettled: async () => { await whenQuiet(); envV10?.startVegetation?.(); applyTod(); requestRender(); },      // vegetation (instanced cards, no bytes in the GLB) comes last, after every part
  });
  progressive.start().catch(error => {
    if (assetState.core.loaded) { console.warn('secondary assets stopped', error); assetState.failed.push({ part: '*', phase: 'run', error: String(error?.message ?? error).slice(0, 200) }); return; }
    if (!assetState.core.downloadedAt) { console.warn('core part failed, falling back to the single GLB', error); assetState.failed.push({ part: 'core', phase: 'fetch', error: String(error?.message ?? error).slice(0, 200) }); loadSingleModel(); return; }
    diag.error('onModel', error?.stack ?? error); host.onError(error, 'onModel');
  });
}
host.onProgress(0.08);
return api;
}
