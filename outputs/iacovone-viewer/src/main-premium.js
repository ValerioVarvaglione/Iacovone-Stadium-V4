import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { batchStatic, instanceColumns } from './batch-static.js';
import { batchUrban } from './batch-urban.js';
import { createSeatRenderer } from './seats.js';
import { createSky } from './sky.js';
import { createDirector, ease } from './director.js';
import './premium.css';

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

const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x8d8a7a, 0.6); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 2.8); sun.position.set(120, 170, 90);
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 130, bottom: -130, near: 20, far: 460 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6; scene.add(sun);
const moon = new THREE.DirectionalLight(0x8fb2ff, 0, 0); moon.position.set(-90, 140, -60); scene.add(moon);
const fieldLights = [];
const grassMaterials = [];   // lit by the floodlights at night: a soft emissive term keeps the pitch readable
for (const z of [-45, 45]) { const light = new THREE.PointLight(0xe8f0ff, 0, 150, 1); light.position.set(0, 31, z); scene.add(light); fieldLights.push(light); }

/* ───────────────────────── quality / performance ───────────────────────── */
const frameIntervals = [], cpuTimes = [];
let qualityChoice = (params.get('quality') || 'auto').toUpperCase();
let profile = 'MEDIUM', dprMax = 1.5, dpr = 1.5, renderedFrames = 0, lastFrame = null, lastAdapt = 0;
function profileFromChoice() {
  if (['LOW', 'MEDIUM', 'HIGH'].includes(qualityChoice)) return qualityChoice;
  return (navigator.deviceMemory ?? 8) <= 4 ? 'LOW' : 'MEDIUM';
}
function applyProfile() {
  profile = profileFromChoice();
  dprMax = Math.min(devicePixelRatio, profile === 'LOW' ? 1 : profile === 'MEDIUM' ? 1.5 : 2);
  dpr = dprMax;
  renderer.setPixelRatio(dpr);
  renderer.setSize(viewport.clientWidth, viewport.clientHeight);
  sun.castShadow = profile !== 'LOW';
  shadowDirty = true;
  seats?.setLOD(lod, profile, selectedSeat);
  updateContextVisibility();
  requestRender();
}
let shadowDirty = true, seats = null;
const pushLimited = (list, value) => { list.push(value); if (list.length > 180) list.shift(); };
const percentile = (list, p) => { if (!list.length) return null; const xs = [...list].sort((a, b) => a - b); return xs[Math.min(xs.length - 1, Math.floor(xs.length * p))]; };
const mean = xs => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : null);

/* ───────────────────────── time of day ───────────────────────── */
let tod = 0, todTarget = 0;
const envs = { day: sky.bakeEnvironment(renderer, 0), night: sky.bakeEnvironment(renderer, 1) };
const roof = [], facade = [];
const lerp = THREE.MathUtils.lerp, tmpColor = new THREE.Color(), tmpColor2 = new THREE.Color();
function applyTod() {
  sky.apply(tod);
  sky.horizonColor(scene.fog.color);
  scene.fog.density = lerp(0.00052, 0.0007, tod);
  const useNight = tod > 0.5;
  if (scene.environment !== (useNight ? envs.night : envs.day)) scene.environment = useNight ? envs.night : envs.day;
  scene.environmentIntensity = lerp(1.0, 0.55, tod);
  hemi.color.set(0xcfe3ff).lerp(tmpColor.set(0x3a5a96), tod);
  hemi.groundColor.set(0x8d8a7a).lerp(tmpColor.set(0x1a1630), tod);
  hemi.intensity = lerp(0.6, 0.32, tod);
  sun.intensity = lerp(2.8, 0, tod); moon.intensity = lerp(0, 0.7, tod);
  fieldLights.forEach(light => { light.intensity = lerp(0, 520, tod); });
  renderer.toneMappingExposure = lerp(1.0, 1.15, tod);
  for (const object of roof) {
    const material = object.material;
    material.color.copy(object.userData.dayColor).multiplyScalar(lerp(1, object.name.includes('perimeter_skin') ? 0.16 : 0.5, tod));
    material.metalness = lerp(object.name.includes('V51') ? 0.38 : 0.55, 0.2, tod);
  }
  for (const object of facade) {
    const material = object.material;
    if (object.name.includes('V51')) {
      material.metalness = lerp(0.38, 0.2, tod);
      material.emissive.set(0x000000).lerp(tmpColor.set(0x7d93a8), tod); material.emissiveIntensity = lerp(0, 0.4, tod);
    } else {
      const continuous = object.name.includes('continuous');
      material.metalness = lerp(0.65, 0.3, tod);
      material.emissive.set(0x16232c).lerp(tmpColor.set(continuous ? 0x7696c5 : 0x1b395c), tod);
      material.emissiveIntensity = lerp(0.08, continuous ? 0.75 : 0.22, tod);
    }
  }
  for (const material of grassMaterials) { material.emissive.copy(material.color); material.emissiveIntensity = lerp(0, 0.34, tod); }
  updateContextTint();
  shadowDirty = true;
}

/* ───────────────────────── scene state ───────────────────────── */
let stadium = null, loaded = false, rowTargets = [], urbanMeshes = [], ctxMaterials = [], collision = [];
let step = 'explore', sectorFocus = null, selectedSeat = null, lod = 'OVERVIEW';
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
const modeOf = { explore: 'EXTERIOR', sector: 'BOOKING', seat: 'SEAT' };
const lodOf = { explore: 'OVERVIEW', sector: 'SECTOR', seat: 'SEAT' };

/* ───────────────────────── camera shots ───────────────────────── */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/* Distance at which a subject of radius r fits the narrower view axis. */
const fitDistance = (r, fov) => {
  const tan = Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  return r / (tan * Math.min(camera.aspect, 1.7));
};
/* On wide screens the contextual panel sits bottom-left: slide the subject to the right. */
function compose(shot, amount = 0.09) {
  if (innerWidth < 1000 || camera.aspect < 1.3) return shot;
  const forward = shot.target.clone().sub(shot.position), distance = forward.length();
  const right = forward.normalize().cross(V(0, 1, 0)).normalize();
  const shift = amount * 2 * distance * Math.tan(THREE.MathUtils.degToRad(shot.fov) / 2) * camera.aspect;
  shot.position.addScaledVector(right, -shift); shot.target.addScaledVector(right, -shift);
  return shot;
}
const portrait = () => camera.aspect < 0.8;
function heroShot() {
  const fov = portrait() ? 50 : 36, target = V(0, 9, 0), dir = V(150, 53, 190).normalize();
  const distance = Math.min(Math.max(fitDistance(portrait() ? 100 : 122, fov), 205), 560);
  return compose({ position: target.clone().addScaledVector(dir, distance), target, fov });
}
function overviewShot() {
  const fov = portrait() ? 50 : 40, dir = V(0, 0.58, 0.81).normalize(), target = V(0, 2, 0);
  const distance = Math.min(Math.max(fitDistance(portrait() ? 116 : 112, fov), 250), 600);
  return compose({ position: target.clone().addScaledVector(dir, distance), target, fov });
}
function focusShot(sector) {
  const info = SECTORS[sector], n = V(...info.n), perp = V(n.z, 0, -n.x);
  const centre = n.clone().multiplyScalar(sector === 'north' || sector === 'south' ? 68 : 52).setY(7);
  const f = Math.max(1, 1.1 / camera.aspect);
  const position = centre.clone().addScaledVector(n, -112 * f).addScaledVector(perp, 26).setY(66 * f);
  return compose({ position, target: centre.clone().addScaledVector(n, 8).setY(5), fov: 40 }, 0.06);
}
function seatShot(seat) {
  const position = V(seat.x, seat.y + 1.2, seat.z);
  const towards = V(-seat.x, 5 - position.y, -seat.z).normalize();
  return { position, target: position.clone().addScaledVector(towards, 0.3), fov: portrait() ? 82 : 64, seat };
}
function seatApproach(seat) {                 // waypoint over the pitch side of the seat, never behind the stand
  const radial = V(seat.x, 0, seat.z).normalize();
  return V(seat.x, seat.y + 11, seat.z).addScaledVector(radial, -15);
}

/* Build the flight for a step change. Shared by go() and the path probe. */
function plan(next, opts = {}) {
  const from = step, start = camera.position.clone();
  let shot, via = [], duration = 2.2, easing = ease.inOutCubic;
  if (next === 'explore') {
    shot = heroShot();
    if (from === 'seat') {
      const b = seatApproach(selectedSeat);
      via = [b, V(b.x * 0.35, 120, b.z * 0.35), shot.position.clone().lerp(V(0, 120, 0), 0.25)]; duration = 3.6;
    } else { via = [start.clone().lerp(shot.position, 0.5).add(V(0, 28, 0))]; duration = 2.6; }
  } else if (next === 'sector') {
    shot = opts.sector ? focusShot(opts.sector) : overviewShot();
    if (from === 'seat') {
      const b = seatApproach(selectedSeat);
      via = [b, shot.position.clone().lerp(b, 0.35).add(V(0, 30, 0))]; duration = 2.8;
    } else if (from === 'sector') { via = [start.clone().lerp(shot.position, 0.5).add(V(0, 12, 0))]; duration = opts.sector ? 1.9 : 1.8; }
    else { via = [start.clone().lerp(shot.position, 0.5).add(V(0, 26, 0))]; duration = 2.4; }
  } else {
    shot = seatShot(opts.seat);
    const b = seatApproach(opts.seat);
    via = [start.clone().lerp(b, 0.55).add(V(0, Math.max(0, 70 - start.y * 0.2), 0)), b]; duration = 3.0; easing = ease.inOutQuart;
    if (from === 'seat') { via = []; duration = 0.8; easing = ease.inOutCubic; }
  }
  return { from, to: next, shot, via, duration, easing };
}

/* Portrait: the bottom sheet hides the lower part of the canvas, so shift the image up to
   keep the subject centred in the free area. */
const panelEl = $('#panel');
function updateViewOffset() {
  const w = viewport.clientWidth, h = viewport.clientHeight;
  if (camera.aspect >= 0.9 || innerWidth > 760) { if (camera.view?.enabled) camera.clearViewOffset(); return; }
  const top = 70, bottom = h - panelEl.getBoundingClientRect().top + 8;
  const free = Math.max(120, h - top - bottom), centre = top + free / 2;
  camera.setViewOffset(w, h, 0, Math.round(h / 2 - centre), w, h);
}

/* ───────────────────────── step machine ───────────────────────── */
function go(next, opts = {}) {
  if (!loaded) return;
  if (next === 'seat') {
    selectedSeat = opts.seat ?? selectedSeat ?? seats.representative(opts.sector ?? sectorFocus ?? 'west');
    sectorFocus = selectedSeat.sector;
  } else if (next === 'sector') {
    sectorFocus = opts.sector ?? null;
    selectedSeat = sectorFocus ? (opts.seat ?? seats.representative(sectorFocus)) : selectedSeat;
  } else sectorFocus = null;

  const flight = plan(next, { sector: sectorFocus, seat: selectedSeat });
  const previous = step;
  step = next; app.dataset.step = next;
  introSkip();
  travel = { from: previous, to: next };
  controls.enabled = false; controls.autoRotate = false; autoRotateUntil = 0;
  hideHint();
  if (next !== 'explore') { lod = lodOf[next]; seats.setLOD(lod, profile, selectedSeat); }
  seats.setSelected(selectedSeat, next === 'sector' && !!sectorFocus);
  updateContextVisibility();
  ctxDimTarget = next === 'explore' ? 0 : next === 'sector' ? 0.5 : 0.3;
  renderUI(previous);
  const duration = opts.instant || reduced ? 0 : flight.duration;
  // The director owns the camera during a flight, and an instant change must not be clamped by the previous step's limits.
  if (duration === 0) applyConstraints(next); else releaseConstraints();
  director.fly({
    position: flight.shot.position, target: flight.shot.target, fov: flight.shot.fov, via: flight.via, duration, easing: flight.easing,
    onDone() {
      travel = null;
      if (next === 'explore') { lod = 'OVERVIEW'; seats.setLOD(lod, profile); updateContextVisibility(); autoRotateUntil = reduced ? 0 : performance.now() + 7000; }
      applyConstraints(next);
      controls.enabled = true; shadowDirty = true; requestRender();
    },
  });
  if (duration === 0) snapFades();
  requestRender();
}
function releaseConstraints() {
  Object.assign(controls, { enableZoom: false, minDistance: 0, maxDistance: Infinity, minPolarAngle: 0, maxPolarAngle: Math.PI });
}
function applyConstraints(which) {
  if (which === 'seat') {
    Object.assign(controls, { enableZoom: false, minDistance: 0.05, maxDistance: 1, minPolarAngle: 0.15, maxPolarAngle: Math.PI * 0.86, rotateSpeed: 0.45 });
  } else if (which === 'sector') {
    Object.assign(controls, { enableZoom: true, minDistance: 30, maxDistance: 430, minPolarAngle: 0, maxPolarAngle: Math.PI * 0.47, rotateSpeed: 0.6 });
  } else {
    Object.assign(controls, { enableZoom: true, minDistance: 50, maxDistance: 560, minPolarAngle: 0, maxPolarAngle: Math.PI * 0.48, rotateSpeed: 0.7 });
  }
  camera.near = which === 'seat' ? 0.08 : 0.5; camera.updateProjectionMatrix();
}

/* ───────────────────────── fades (roof / facade / context) ───────────────────────── */
function fadeTargets() {
  const progress = director.progress, moving = travel !== null;
  let roofTarget = 1, facadeTarget = 1;
  if (step === 'sector') { roofTarget = 0; facadeTarget = 0; }
  else if (moving && step === 'seat') roofTarget = progress < 0.78 ? 0 : 1;
  else if (moving && step === 'explore' && travel.from !== 'explore') roofTarget = progress < 0.68 ? 0 : 1;
  if (moving && step === 'seat' && travel.from === 'sector') facadeTarget = 0;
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
  setOpacity(roof, roofOpacity); setOpacity(facade, facadeOpacity); updateContextTint();
}
function updateContextVisibility() {
  for (const object of urbanMeshes) {
    const far = object.name.includes('BATCH_FAR'), medium = object.name.includes('BATCH_MEDIUM');
    object.visible = !(profile === 'LOW' && far) && !(step === 'seat' && (far || medium));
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
  sector: ['Mappa dei settori', 'Scegli il settore', 'Tocca una tribuna sul modello o scegli dall’elenco. La copertura si apre per mostrare le gradinate.'],
  focus: ['Settore', '', 'Tocca un posto sulla gradinata oppure guarda dal posto suggerito.'],
  seat: ['Vista dal posto', 'Il tuo posto', 'Trascina per guardarti intorno. La vista è indicativa.'],
};
const ui = {
  body: $('#panel-body'), eyebrow: $('#p-eyebrow'), title: $('#p-title'), copy: $('#p-copy'),
  explore: $('#a-explore'), sector: $('#a-sector'), focus: $('#a-focus'), seat: $('#a-seat'),
  seatId: $('#seat-id'), seatSector: $('#seat-sector'), markers: $('#markers'), hint: $('#hint'),
};
function renderUI(previous) {
  const key = step === 'sector' && sectorFocus ? 'focus' : step;
  const [eyebrow, title, copy] = COPY[key];
  if (!reduced) { ui.body.style.animation = 'none'; void ui.body.offsetWidth; ui.body.style.animation = ''; }
  ui.eyebrow.textContent = eyebrow;
  ui.title.textContent = key === 'focus' ? SECTORS[sectorFocus].label : title;
  ui.copy.textContent = copy;
  ui.explore.hidden = key !== 'explore'; ui.sector.hidden = key !== 'sector';
  ui.focus.hidden = key !== 'focus'; ui.seat.hidden = key !== 'seat';
  document.querySelectorAll('[data-step-btn]').forEach(button => {
    if (button.dataset.stepBtn === step) button.setAttribute('aria-current', 'step'); else button.removeAttribute('aria-current');
  });
  document.querySelectorAll('.chip[data-sector]').forEach(chip => chip.setAttribute('aria-pressed', String(chip.dataset.sector === sectorFocus)));
  document.querySelectorAll('.marker').forEach(marker => marker.setAttribute('aria-pressed', String(marker.dataset.sector === sectorFocus)));
  app.dataset.view = key;
  ui.markers.classList.toggle('on', key === 'sector');
  if (selectedSeat) {
    ui.seatId.textContent = selectedSeat.id;
    ui.seatSector.textContent = `${SECTORS[selectedSeat.sector].label} · fila ${selectedSeat.row + 1}`;
  }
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
  if (target === 'sector') go('sector'); else if (target === 'seat') go('seat'); else go('explore');
}));
$('#go-sector').addEventListener('click', () => go('sector'));
$('#go-seat').addEventListener('click', () => go('seat'));
$('#back-sectors').addEventListener('click', () => go('sector'));
$('#leave-seat').addEventListener('click', () => go('sector'));
$('#to-exterior').addEventListener('click', () => go('explore'));
document.querySelectorAll('[data-sector]').forEach(el => el.addEventListener('click', () => go('sector', { sector: el.dataset.sector })));
function stepSeat(delta) {
  if (!selectedSeat || step !== 'seat' || director.active) return;
  selectedSeat = seats.neighbour(selectedSeat, delta);
  seats.setLOD(lod, profile, selectedSeat);
  renderUI(step);
  const shot = seatShot(selectedSeat);
  controls.enabled = false;
  director.fly({ ...shot, duration: reduced ? 0 : 0.7, easing: ease.outCubic, onDone() { controls.enabled = true; requestRender(); } });
  requestRender();
}
$('#seat-prev').addEventListener('click', () => stepSeat(-1));
$('#seat-next').addEventListener('click', () => stepSeat(1));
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
    if (step === 'seat') go('sector', sectorFocus ? { sector: sectorFocus } : {}); else if (step === 'sector') go(sectorFocus ? 'sector' : 'explore');
  } else if (step === 'seat' && event.key === 'ArrowLeft') stepSeat(-1);
  else if (step === 'seat' && event.key === 'ArrowRight') stepSeat(1);
  else if (event.key.toLowerCase() === 'd' && !event.metaKey && !event.ctrlKey) { debugPanel.hidden = !debugPanel.hidden; }
});
controls.addEventListener('start', () => { autoRotateUntil = 0; hideHint(); });
controls.addEventListener('change', requestRender);

const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2(), pointerDown = { x: 0, y: 0 };
renderer.domElement.addEventListener('pointerdown', event => { pointerDown.x = event.clientX; pointerDown.y = event.clientY; });
renderer.domElement.addEventListener('pointerup', event => {
  if (!loaded || step !== 'sector' || director.active || Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y) > 6) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const seat = seats.seatFromHit(raycaster.intersectObjects(seats.bodies, false)[0]);
  if (seat) { go('seat', { seat }); return; }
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
  if (Math.abs(tod - todTarget) > 0.002) { tod += Math.sign(todTarget - tod) * Math.min(Math.abs(todTarget - tod), dt / 1.4); applyTod(); active = true; }
  else if (tod !== todTarget) { tod = todTarget; applyTod(); }
  const { roofTarget, facadeTarget } = fadeTargets(), k = 1 - Math.exp(-dt * (reduced ? 60 : 6));
  roofOpacity += (roofTarget - roofOpacity) * k; facadeOpacity += (facadeTarget - facadeOpacity) * k; ctxDim += (ctxDimTarget - ctxDim) * k;
  if (Math.abs(roofOpacity - roofTarget) < 0.004) roofOpacity = roofTarget;
  if (Math.abs(facadeOpacity - facadeTarget) < 0.004) facadeOpacity = facadeTarget;
  if (Math.abs(ctxDim - ctxDimTarget) < 0.004) ctxDim = ctxDimTarget; else updateContextTint();
  if (roofOpacity !== roofTarget || facadeOpacity !== facadeTarget || ctxDim !== ctxDimTarget) active = true;
  setOpacity(roof, roofOpacity); setOpacity(facade, facadeOpacity);
  controls.autoRotate = step === 'explore' && !reduced && now < autoRotateUntil && !director.active;
  if (controls.autoRotate) active = true;
  controls.update();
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
  const startShot = { position: V(430, 250, -430), target: V(0, 0, 0), fov: 30 };
  if (params.get('intro') === '0' || reduced) { director.cancel(); camera.position.copy(hero.position); controls.target.copy(hero.target); camera.fov = hero.fov; camera.updateProjectionMatrix(); finishIntro(true); return; }
  camera.position.copy(startShot.position); controls.target.copy(startShot.target); camera.fov = startShot.fov; camera.updateProjectionMatrix();
  intro.classList.add('done'); introDone = true;
  controls.enabled = false;
  director.fly({ position: hero.position, target: hero.target, fov: hero.fov, duration: 5.2, easing: ease.inOutCubic, lead: 0.12,
    via: [V(330, 160, -170), V(250, 105, 70)], onDone() { finishIntro(false); } });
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
  g.fillStyle = '#3f8c3b'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16000; i++) {
    const x = rand() * 512, y = rand() * 512, len = 2 + rand() * 7;
    g.fillStyle = `rgba(${28 + rand() * 40 | 0},${96 + rand() * 80 | 0},${26 + rand() * 40 | 0},${0.18 + rand() * 0.3})`;
    g.fillRect(x, y, 1.1, len);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return texture;
}
const maxAniso = () => Math.min(8, renderer.capabilities.getMaxAnisotropy());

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
      if (material.name === 'M_Grass.004' || material.name === 'M_GrassStripe.004') {
        material.map = grass; material.color.set(material.name === 'M_Grass.004' ? 0xb4d8ac : 0xe2f7da);
        material.roughness = 0.92; material.emissiveMap = grass; grassMaterials.push(material); material.needsUpdate = true;
      }
    }
    if (object.name.startsWith('ROOF_') || object.name.startsWith('TRUSS_V51_')) {
      object.material = object.material.clone(); object.material.side = THREE.DoubleSide;
      object.userData.dayColor = object.material.color.clone(); roof.push(object); object.castShadow = true;
    }
    if (object.name.startsWith('FACADE_')) { object.material = object.material.clone(); object.material.side = THREE.DoubleSide; facade.push(object); object.castShadow = object.name.includes('V51'); }
    if (object.name.startsWith('ARCH_') || object.name.startsWith('BASE_V51')) { object.castShadow = true; object.receiveShadow = true; }
    if (object.name.startsWith('ENV_') || object.name.startsWith('PITCH_') || object.name.includes('_ROW_')) object.receiveShadow = true;
  });
  textures.forEach(texture => { texture.anisotropy = maxAniso(); });
  collision = [];
  stadium.traverse(object => { if (object.isMesh && (object.name.startsWith('ARCH_') || object.name.includes('_ROW_'))) collision.push(object); });

  const batch = batchStatic(stadium, scene);
  rowTargets = batch.rowTargets;
  batch.batched.forEach(mesh => { if (mesh.name.includes('mowing')) mesh.receiveShadow = true; });
  instanceColumns(stadium, scene);
  const urban = batchUrban(stadium, scene);
  urbanMeshes = [...urban.batches, ...urban.remaining];
  const baseColors = new Map();
  for (const object of urbanMeshes) {
    const material = Array.isArray(object.material) ? object.material[0] : object.material;
    if (material && !baseColors.has(material)) baseColors.set(material, material.color.clone());
  }
  ctxMaterials = [...baseColors].map(([material, base]) => ({ material, base }));
  loadSurfaceTextures();
  for (const entry of ctxMaterials) if (['URB_ground', 'URB_walk', 'URB_parking', 'URB_field', 'URB_asphalt'].includes(entry.material.name)) softenDistantDetail(entry.material);
  seats = createSeatRenderer(scene);
  seats.setLOD(lod, profile);
  updateContextVisibility(); applyTod(); snapFades(); applyConstraints('explore');
  const hero = heroShot(); camera.position.copy(hero.position); controls.target.copy(hero.target); camera.fov = hero.fov; camera.updateProjectionMatrix();
  loaded = true; renderUI(); requestRender();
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
      #endif`);
  };
  material.customProgramCacheKey = () => 'soften-distant-detail';
  material.needsUpdate = true;
}
function loadSurfaceTextures() {
  const loader = new THREE.TextureLoader();
  for (const [name, prefix] of [['URB_asphalt', 'asphalt'], ['M_Asphalt.001', 'asphalt'], ['M_Concrete.004', 'plaster']]) {
    const materials = new Set();
    stadium.traverse(object => { if (object.isMesh) for (const m of Array.isArray(object.material) ? object.material : [object.material]) if (m?.name === name) materials.add(m); });
    if (!materials.size) continue;
    const maps = {};
    for (const channel of ['diffuse', 'normal', 'roughness']) {
      maps[channel] = loader.load(`/textures/${prefix}_${channel}.jpg`, requestRender);
      maps[channel].wrapS = maps[channel].wrapT = THREE.RepeatWrapping; maps[channel].anisotropy = maxAniso();
      if (name === 'M_Asphalt.001') maps[channel].repeat.set(18, 14);
      if (name === 'M_Concrete.004') maps[channel].repeat.set(6, 2);
      if (channel === 'diffuse') maps[channel].colorSpace = THREE.SRGBColorSpace;
    }
    for (const material of materials) {
      Object.assign(material, { map: maps.diffuse, normalMap: maps.normal, roughnessMap: maps.roughness });
      if (prefix === 'asphalt') material.color.setScalar(name === 'M_Asphalt.001' ? 1.9 : 1.35); else material.color.setHex(0xf0efe9);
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
  scene, THREE, go, state: () => ({ step, sectorFocus, seat: selectedSeat?.id ?? null, loaded, tod, introDone, travelling: director.active, roofOpacity, facadeOpacity, ctxDim, camera: camera.position.toArray().map(v => +v.toFixed(1)), fov: camera.fov }),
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
    const saved = { step, sectorFocus, selectedSeat, pos: camera.position.clone() };
    const seat = opts.seat ?? seats.representative(opts.sector ?? 'west');
    const flight = plan(next, { sector: opts.sector ?? null, seat });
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
    return { from: saved.step, to: next, samples: n, segmentHits: hits, minHeightAboveSurface: Number.isFinite(minClear) ? +minClear.toFixed(2) : null, duration: flight.duration };
  },
};

/* ───────────────────────── boot ───────────────────────── */
camera.aspect = viewport.clientWidth / viewport.clientHeight; camera.updateProjectionMatrix();
camera.position.set(430, 250, -430); controls.target.set(0, 0, 0);
applyProfile(); applyTod();
await MeshoptDecoder.ready;
new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('/iacovone-v5-1-web.glb', onModel,
  event => { if (event.total) progress.style.width = `${Math.round(event.loaded / event.total * 90)}%`; },
  error => { console.error(error); $('.intro .sub').textContent = 'Impossibile caricare il modello 3D.'; });
progress.style.width = '8%';
