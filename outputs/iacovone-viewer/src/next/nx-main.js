// NX · Next Experience entry (dev/LAN prototype, separate from production index.html). Wires: core stores → seat instances → picking → camera engine → shell UI.
import '../theme/fonts.css';
import './ui/nx.css';
import * as THREE from 'three';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { seatColorHex } from '../seat-paint.js';
import { createSeatStore, Status } from './core/seat-store.js';
import { createGrid } from './core/spatial-grid.js';
import { createCpuPicker } from './core/pick-cpu.js';
import { createSelectionStore } from './core/selection-store.js';
import { IACOVONE, applyInventory } from './core/stadium-config.js';
import { createSeatInstances, FLAG } from './render/seat-instances.js';
import { loadStadium, modelStats } from './render/stadium-scene.js';
import { applyLook, LOOKS, bakeSeatLight } from './render/night-look.js';
import { enhanceCinematic, CINEMATIC } from './render/look-cinematic.js';
import { createInteraction } from './render/interaction.js';
import { createNxCamera } from './camera/nx-camera.js';
import { createShell } from './ui/shell.js';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree; THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;   // CPU ray tests (selection, seat-view cover) go through a BVH: microseconds per ray instead of a scan of every triangle
const q = new URLSearchParams(location.search), config = IACOVONE, T0 = performance.now();
const LOOK_VARIANT = q.get('look') ?? 'a';   // nx1 = checkpoint-1 look · a = NX-2 cinematic (dynamic) · b = NX-2 baked terraces (+a)
const coarse = matchMedia('(pointer: coarse)').matches || innerWidth < 700, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || q.get('motion') === 'reduced';
const limitSeats = Number(q.get('seats')) || 0;                    // ?seats=400 → prototype slice (first N seats of the real layout around the west stand); default = all 15,512
const profile = { name: q.get('profile') || (coarse ? 'mobile' : 'desktop') };
Object.assign(profile, profile.name === 'mobile' ? { dprMax: 1.5, maxPixels: 1.5e6, msaa: 0, bloom: 0.5, lod0: 5, lod1: 16, lod2: 55 } : { dprMax: 2, maxPixels: 4.2e6, msaa: 4, bloom: 0.5, lod0: 7, lod1: 24, lod2: 78 });
const canvas = document.getElementById('nx-canvas'), ui = document.getElementById('nx-ui');

/* ── data ── */
const allSeats = config.seats(); let seats = allSeats;
if (limitSeats > 0 && limitSeats < allSeats.length) { const west = allSeats.filter(s => s.sector === 'west' && s.tier === 'L' && s.row >= 6 && s.row <= 11 && Math.abs(s.x) < 14).slice(0, limitSeats); seats = west; }
const store = createSeatStore(seats, { sectors: config.sectors, tiers: config.tiers });
const provider = config.statusProvider(allSeats); applyInventory(store, config, provider);
const paint = new Uint32Array(store.count); for (let i = 0; i < store.count; i++) { let c = seatColorHex(seats[i]); const r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255; if (r > 190 && g > 190 && b > 190) c = (Math.round(r * 0.84) << 16) | (Math.round(g * 0.86) << 8) | Math.round(b * 0.92);   /* white mosaic seats: below the bloom threshold under floodlight */ paint[i] = c; }
const selection = createSelectionStore(store, { max: config.maxSeats, storageKey: `nx:${config.id}:${config.event.id}:${store.count}` });
const grid = createGrid(store.x, store.z, store.count, 6), picker = createCpuPicker(store, grid);

/* ── renderer ── */
const gl2 = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
const renderer = new THREE.WebGLRenderer({ canvas, context: gl2 ?? undefined, antialias: false, powerPreference: 'high-performance' });
renderer.info.autoReset = false;                                   // composer renders several passes per frame: accumulate over the WHOLE frame, reset once in render()
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.3, 4200);
const shell = createShell({ root: ui, store, selection, config, actions: {
  enterSeat: i => enterSeat(i), exitSeat: () => exitSeat(), remove: i => selection.remove(i), clear: () => selection.clear(), home: () => nxCam.goHome(), addAdjacent: () => addAdjacent(),
  seatStep: (dRow, dSeat) => seatStep(dRow, dSeat), toggleCurrent: () => toggleSeat(viewSeat), openFallback: () => openFallback() } });
shell.setLoading(0.05, 'Preparo i posti…');

const posts = new Map(); const look = LOOKS.night; let dpr = Math.min(devicePixelRatio, profile.dprMax), dprNow = dpr, needs = true, settleAt = 0, composer = null, bloomPass = null;
function applySize() {
  const w = innerWidth, h = innerHeight; const cap = Math.sqrt(profile.maxPixels / (w * h)); dpr = Math.min(devicePixelRatio, profile.dprMax, cap); dprNow = Math.min(dprNow || dpr, dpr);
  renderer.setPixelRatio(dprNow); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); composer?.setPixelRatio(dprNow); composer?.setSize(w, h); if (typeof markSized === 'function') markSized(); needs = true;
}
const instances = createSeatInstances({ store, paint, look: look.seats, scene, lodRadii: [profile.lod0, profile.lod1, profile.lod2] });
instances.setBake(bakeSeatLight(store));
selection.restore();                                                // selection persists across reloads (key = venue/event/seat count)
for (const i of selection.list()) instances.setFlag(i, FLAG.SELECTED, true);

/* ── camera ── */
const portrait = () => innerWidth / innerHeight < 0.9;
const heroPose = () => { const target = new THREE.Vector3(0, 2, 0), p = portrait() ? new THREE.Vector3(-400, 300, 150) : new THREE.Vector3(-130, 128, 172); return { position: p, target, fov: portrait() ? 44 : 38 }; };   // portrait: look along the long axis so the bowl uses the screen height
const nxCam = createNxCamera({ camera, dom: canvas, store, reducedMotion: reduced, onChange: () => { needs = true; settleAt = performance.now() + 350; } });
const hp = heroPose(); camera.position.copy(hp.position); nxCam.controls.target.copy(hp.target); camera.fov = hp.fov; camera.updateProjectionMatrix(); camera.lookAt(hp.target); nxCam.controls.update(); nxCam.setHome(hp);
applySize(); addEventListener('resize', applySize);

/* ── model + look (progressive: seats and sky are on screen before the 7 MB GLB arrives) ── */
function onVariant({ scene: sc, renderer: rd, model: m, hemi, spots }) {
  const p = CINEMATIC; hemi.intensity = p.look.hemiIntensity; for (const sp of spots) sp.intensity = p.look.spotIntensity; rd.toneMappingExposure = p.look.exposure; sc.fog.density = p.look.fogDensity;
  if (m.sets) enhanceCinematic({ scene: sc, model: m, renderer: rd, instances, p });
  if (bloomPass) bloomPass.strength = p.look.bloom.strength;
}
let model = null, lookState = null, occluders = [], sight = [], interaction = null;
const seatKey = i => `${i}`;
/* Two post chains kept alive (no multisampling / MSAA): switching render targets by dispose()+realloc stalled ~300 ms per switch (measured), swapping between two live chains costs nothing. */
const sizeKey = () => `${dprNow.toFixed(3)}:${innerWidth}x${innerHeight}`;
function makePost(samples) {
  const rt = new THREE.WebGLRenderTarget(innerWidth * dprNow, innerHeight * dprNow, { type: THREE.HalfFloatType, samples });
  const c = new EffectComposer(renderer, rt); c.setPixelRatio(dprNow); c.setSize(innerWidth, innerHeight);
  c.addPass(new RenderPass(scene, camera)); const b = new UnrealBloomPass(new THREE.Vector2(innerWidth * profile.bloom, innerHeight * profile.bloom), look.bloom.strength, look.bloom.radius, look.bloom.threshold); c.addPass(b); c.addPass(new OutputPass());
  return { composer: c, bloom: b, key: sizeKey() };
}
function activatePost(samples) {
  let p = posts.get(samples); if (!p) { p = makePost(samples); posts.set(samples, p); }
  if (p.key !== sizeKey()) { p.composer.setPixelRatio(dprNow); p.composer.setSize(innerWidth, innerHeight); p.key = sizeKey(); } composer = p.composer; bloomPass = p.bloom;
}
function initPost() { activatePost(profile.msaa); if (profile.msaa) { activatePost(0); activatePost(profile.msaa); } }
lookState = applyLook({ scene, renderer, model: { materials: [] }, variant: LOOK_VARIANT, onVariant }); initPost();
const base = import.meta.env.BASE_URL, single = q.get('model') === 'single';
const modelUrls = single ? `${base}${config.model.url}` : (q.get('model') === 'nx1' ? config.model.partsNx1 : config.model.parts).map(u => `${base}${u}`);   // ?model=nx1 = R3 geometry (A/B), default = NX-2 corrected geometry
function onModelReady(m) {
  model = m; scene.add(m.root); const st = modelStats(m.root);
  lookState.dispose(); lookState = applyLook({ scene, renderer, model: m, variant: LOOK_VARIANT, onVariant });                // re-apply with the model's materials (emissives)
  refreshSets(); setupLamps(); interaction = interaction ?? buildInteraction(); window.__nx.modelStats = st; shell.setLoading(1, 'Pronto'); shell.ready(); readyAt = performance.now() - T0; needs = true;
}
let lampMats = [], lampCenters = [];
function setupLamps() {
  const box = new THREE.Box3(), c = new THREE.Vector3(), mats = new Set(); lampCenters = [];
  for (const o of model.sets.lamps) { box.setFromObject(o); box.getCenter(c); lampCenters.push(c.clone()); for (const m of [].concat(o.material)) mats.add(m); }
  for (const [x, z] of look.spots.at) lampCenters.push(new THREE.Vector3(x, look.spots.y, z));
  lampMats = [...mats].map(m => ({ m, base: m.emissiveIntensity })); nxCam.avoid.length = 0; for (const p of lampCenters) nxCam.avoid.push({ x: p.x, y: p.y, z: p.z, r: 38 });
}
/* lamp glare: emissive of lamps/projectors fades with proximity so the bloom never whites out the screen when the camera is close to a floodlight */
function updateLamps() { if (!lampMats.length) return; let d = Infinity; for (const p of lampCenters) d = Math.min(d, camera.position.distanceTo(p)); const k = THREE.MathUtils.clamp((d - 14) / 46, 0.12, 1); for (const l of lampMats) l.m.emissiveIntensity = l.base * k; }
function refreshSets() { occluders = model.sets.occluders.filter(o => !/truss|TRUSS/.test(o.name)); sight = model.sets.occluders.filter(o => !/truss|TRUSS|FACADE/.test(o.name)); buildBvh(occluders); }
/** BVH per occluder mesh (indirect: the render index buffer is never touched), built in idle slices so loading never stalls */
let bvhStats = { meshes: 0, tris: 0, ms: 0, done: false };
function buildBvh(list) {
  const todo = list.filter(o => !o.geometry.boundsTree); const idle = window.requestIdleCallback ?? (f => setTimeout(f, 16)); bvhStats.done = false;
  const step = () => { const t0 = performance.now(); while (todo.length && performance.now() - t0 < 12) { const o = todo.shift(); const g = o.geometry; g.computeBoundsTree({ indirect: true, maxLeafSize: 16 }); o.raycast = acceleratedRaycast;   /* only the occluders: every other object keeps the stock raycast */ bvhStats.meshes++; bvhStats.tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } bvhStats.ms += performance.now() - t0; if (todo.length) idle(step); else { bvhStats.done = true; needs = true; } };
  idle(step);
}
loadStadium(modelUrls, { onProgress: p => shell.setLoading(0.1 + p * 0.85, 'Carico lo stadio…') }).then(m => {
  onModelReady(m);
  // deferred parts (truss, urban context) stream in after the first useful frame; the look is re-applied once all are in
  if (m.parts > 1) (window.requestIdleCallback ?? (f => setTimeout(f, 200)))(() => m.loadMore(() => { needs = true; }).then(() => { lookState.dispose(); lookState = applyLook({ scene, renderer, model: m, variant: LOOK_VARIANT, onVariant }); refreshSets(); setupLamps(); window.__nx.modelStats = modelStats(m.root); window.__nx.fullyLoadedAt = performance.now() - T0; needs = true; }).catch(err => console.warn('deferred model parts failed', err)));
}).catch(err => { console.error(err); shell.flash('Il modello 3D non è disponibile: apro la pianta 2D.'); shell.ready(); openFallback(); });
let readyAt = 0;
function buildInteraction() {
  return createInteraction({ dom: canvas, camera, nxCam, picker, store, selection, instances, occluders: () => occluders, getViewport: () => [innerWidth, innerHeight],
    onHover: (i, x, y) => { shell.setTip(i ?? -1, x, y); needs = true; }, onTapSeat: (i, e) => { if (e?.touch) shell.setTip(-1); tapSeat(i, e); }, onTapEmpty: () => { shell.setTip(-1); }, onZoomRequest: i => nxCam.zoomTo(new THREE.Vector3(store.x[i], store.floorY[i] + 0.5, store.z[i]), { stop: coarse ? 34 : 28 }),
    onMarquee: ev => { if (!ev.live) { const idx = interaction.marqueeSeats(ev.x0, ev.y0, ev.x1, ev.y1); const n = selection.addMany(idx); shell.flash(n ? `${n} posti aggiunti` : idx.truncated ? 'Area troppo grande: riduci il riquadro' : 'Nessun posto libero nell’area'); } } });
}
interaction = buildInteraction();

/* ── selection ⇄ instances ── */
let lastSel = new Set(selection.list());
selection.subscribe(list => { const now = new Set(list); for (const i of lastSel) if (!now.has(i)) instances.setFlag(i, FLAG.SELECTED, false); for (const i of now) if (!lastSel.has(i)) instances.setFlag(i, FLAG.SELECTED, true); lastSel = now; if (viewSeat >= 0) shell.refreshSeatToggle(viewSeat); needs = true; });
function tapSeat(i) {
  shell.hideHint(); const st = store.status[i];
  if (st !== Status.AVAILABLE) { shell.flash(`${shell.label(i)}: ${['libero', 'venduto', 'riservato agli abbonati', 'non vendibile', 'trattenuto'][st]}`); return; }
  toggleSeat(i);
}
function toggleSeat(i) {
  if (i < 0) return; const r = selection.toggle(i);
  if (!r.ok) shell.flash(r.reason === 'limit' ? `Massimo ${selection.max} posti per ordine` : 'Questo posto non è disponibile');
  else if (r.selected && viewSeat < 0) { const c = viewCover(i); if (c.cover >= 0.25 && !UNDER_DECK(c.blocker)) shell.flash(`${c.cover >= 0.4 ? 'Visuale molto limitata' : 'Visuale parzialmente coperta'}: circa ${Math.round(c.cover * 100)} % dell’inquadratura è coperto ${FRIENDLY_DA(c.blocker)}. Controlla «Vedi dal posto» prima di confermare`); }
  if (r.ok) shell.say(`${r.selected ? 'Posto aggiunto' : 'Posto rimosso'}: ${shell.label(i)}. Totale ${selection.size} posti, ${selection.total()} euro.`);
}
function addAdjacent() {
  const list = selection.list(); for (const s of [...list].reverse()) for (const d of [1, -1]) { let k = s; while ((k = store.step(k, d)) >= 0 && selection.has(k) && store.adjacent(k, store.step(k, -d))) { /* walk over the chosen block */ } if (k >= 0 && !selection.has(k) && store.status[k] === Status.AVAILABLE && store.adjacent(store.step(k, -d), k)) { if (selection.toggle(k).ok) { shell.flash(`Aggiunto ${shell.seatName(k).toLowerCase()}`); return; } } }
  shell.flash('Nessun posto libero accanto');
}

/* ── seat view (faithful: the eye stays at the real seat; obstructions are REPORTED, never worked around) ── */
let viewSeat = -1; const ray = new THREE.Raycaster(); ray.firstHitOnly = true;
const PITCH_POINTS = []; for (const x of [-48, -24, 0, 24, 48]) for (const z of [-30, 0, 30]) PITCH_POINTS.push([x, 1, z]);   // 15 sight lines to the pitch
const MODEL_MASS = /stand_body|mezzanine/;                           // concrete masses of the 3D model: when the eye is INSIDE one, that is a modelling mismatch, not a real obstruction
const FRIENDLY = n => /V10SB/.test(n) ? 'il tabellone' : /ROOF|roof/.test(n) ? 'la copertura' : 'una struttura';
/** share of the seat-view FRAME covered by a scoreboard or by structure within 5 m (rays over the real frustum of the seat view, not just 15 pitch points) */
const NEAR_OK = /rail|glass|bench|front_wall|apron|goal|aisle|step|sign|SIGN|lamp|projector|NX_SKY/;
function viewCover(i) {
  const pose = nxCam.seatPose(i, innerWidth / innerHeight), cam = new THREE.PerspectiveCamera(pose.fov, innerWidth / innerHeight, 0.1, 400); cam.position.copy(pose.position); cam.lookAt(pose.aim); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const GX = 15, GY = 9; let hit = 0, n = 0; const o = new THREE.Vector3(), name = {};
  for (let gx = 0; gx < GX; gx++) for (let gy = 0; gy < GY; gy++) {
    o.set((gx + .5) / GX * 2 - 1, (gy + .5) / GY * 2 - 1, 0.5).unproject(cam).sub(cam.position).normalize(); ray.set(cam.position, o); ray.near = 0.05; ray.far = 400; const h = ray.intersectObjects(sight, false)[0]; n++;
    if (h && (/V10SB/.test(h.object.name) || (h.distance < 5 && h.point.y < pose.position.y + 1 && h.point.y > pose.position.y - 0.4 && !NEAR_OK.test(h.object.name)))) { hit++; name[h.object.name] = (name[h.object.name] ?? 0) + 1; }
  }
  const top = Object.entries(name).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
  return { cover: hit / n, blocker: top };
}
function analyzeView(i) {
  const eye = nxCam.eyeOf(i).position, hits = []; let near = false, blocker = '', mass = null;
  for (const [x, y, z] of PITCH_POINTS) { const to = new THREE.Vector3(x, y, z), d = eye.distanceTo(to); ray.set(eye, to.clone().sub(eye).normalize()); ray.near = 0.05; ray.far = d; const h = ray.intersectObjects(sight, false)[0]; if (h) { hits.push(h); if (h.distance < 3) near = true; blocker ||= h.object.name; if (h.distance < 3 && MODEL_MASS.test(h.object.name)) mass ||= h.object; } }
  const vc = viewCover(i);
  return { blocked: hits.length, of: PITCH_POINTS.length, near, blocker, mass, cover: vc.cover, coverBlocker: vc.blocker };
}
const FRIENDLY_DA = n => /V10SB/.test(n) ? 'dal tabellone' : /ROOF|roof/.test(n) ? 'dalla copertura' : 'da una struttura';
const UNDER_DECK = n => /mezzanine|upper_stand|upper_rake|STRUCT_/.test(n);
const noteFor = a => { if (a.mass) return 'Visuale molto limitata da una struttura del modello 3D (stima): la vista reale non è garantita.'; const pc = Math.round(a.cover * 100);
  if (a.cover >= 0.12 && UNDER_DECK(a.coverBlocker) && a.blocked === 0) return `Posto sotto il secondo anello: la struttura sopra di te copre circa ${pc} % dell’inquadratura, il campo resta visibile (stima dal modello 3D)`;
  if (a.cover >= 0.4) return `Visuale molto limitata: circa ${pc} % dell’inquadratura è coperto ${FRIENDLY_DA(a.coverBlocker || a.blocker)} (stima dal modello 3D)`;
  if (a.cover >= 0.12) return `Visuale parzialmente coperta: circa ${pc} % dell’inquadratura è coperto ${FRIENDLY_DA(a.coverBlocker || a.blocker)} (stima dal modello 3D)`;
  if (a.blocked === 0) return ''; return a.near ? `Visuale molto limitata ${FRIENDLY_DA(a.blocker)} vicin${/V10SB/.test(a.blocker) ? 'o' : 'a'} (stima dal modello 3D)` : `Parte del campo è coperta ${FRIENDLY_DA(a.blocker)} (stima dal modello 3D)`; };
function enterSeat(i) { if (!(i >= 0 && i < store.count)) return; const wasIn = viewSeat >= 0; viewSeat = i; shell.hideHint(); const a = analyzeView(i); if (!wasIn) history.pushState({ nx: 'seat' }, ''); nxCam.enterSeat(i); shell.setSeatView(true, i, { note: noteFor(a) }); window.__nx.lastView = { blocked: a.blocked, of: a.of, near: a.near, blocker: a.blocker, massHidden: !!a.mass, cover: a.cover }; shell.say(`Vista dal posto: ${shell.label(i)}`); needs = true; }
function exitSeat(fromPop) { if (viewSeat < 0) return; viewSeat = -1; if (!fromPop && history.state?.nx === 'seat') history.back(); nxCam.exitSeat(); shell.setSeatView(false, -1); needs = true; }
function seatStep(dRow, dSeat) { if (viewSeat < 0) return; const n = dRow ? store.nearInRow(viewSeat, dRow) : store.step(viewSeat, dSeat); if (n < 0 || (dSeat && !store.adjacent(viewSeat, n))) { shell.flash('Fine della fila'); return; } enterSeat(n); }


/* seat view: drag = look around, pinch/wheel = field of view (position never changes) */
{ const ptr = new Map(); let pinch0 = 0, fov0 = 1, last = null;
  const dist = () => { const [a, b] = [...ptr.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  canvas.addEventListener('pointerdown', e => { if (nxCam.mode !== 'seat') return; ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptr.size === 2) { pinch0 = dist(); fov0 = camera.fov; } last = { x: e.clientX, y: e.clientY }; }, { passive: true });
  canvas.addEventListener('pointermove', e => { if (nxCam.mode !== 'seat' || !ptr.has(e.pointerId)) return; const p = ptr.get(e.pointerId); const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (ptr.size === 2) { const d = dist(); if (pinch0 > 0) { nxCam.zoomFov((fov0 * pinch0 / d) / nxCam.baseFov); } needs = true; } else { nxCam.look(dx, dy); needs = true; } }, { passive: true });
  const up = e => { ptr.delete(e.pointerId); };
  canvas.addEventListener('pointerup', up, { passive: true }); canvas.addEventListener('pointercancel', up, { passive: true }); canvas.addEventListener('pointerleave', up, { passive: true });
  canvas.addEventListener('wheel', e => { if (nxCam.mode !== 'seat') return; nxCam.zoomFov(camera.fov / nxCam.baseFov * (1 + Math.sign(e.deltaY) * 0.08)); needs = true; e.preventDefault(); }, { passive: false });
}
addEventListener('popstate', () => { if (viewSeat >= 0) exitSeat(true); });

/* ── keyboard: arrows move a seat cursor in explore mode; in seat view they change seat ── */
let kb = -1;
function setKb(i) { if (kb >= 0) instances.setFlag(kb, FLAG.HOVER, false); kb = i; if (i >= 0) { instances.setFlag(i, FLAG.HOVER, true); shell.setTip(i, innerWidth / 2, 90); shell.say(shell.label(i)); } needs = true; }
addEventListener('keydown', e => {
  if (e.target?.closest?.('.nx-modal, .nx-sheet, input, select, textarea')) return; const k = e.key;
  if (viewSeat >= 0) { if (k === 'ArrowLeft') seatStep(0, -1); else if (k === 'ArrowRight') seatStep(0, 1); else if (k === 'ArrowUp') seatStep(1, 0); else if (k === 'ArrowDown') seatStep(-1, 0); else if (k === 'Enter' || k === ' ') toggleSeat(viewSeat); else if (k === 'Escape' || k === 'Backspace') exitSeat(); else return; e.preventDefault(); return; }
  if (e.target !== canvas) return; let n = -1;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(k)) {
    if (kb < 0) { const sel = selection.list(); const p = new THREE.Vector3(); const r = interaction.pick(innerWidth / 2, innerHeight / 2); n = r.index >= 0 ? r.index : sel[0] ?? store.indexOf('L-10-0030'); }
    else n = k === 'ArrowLeft' ? store.step(kb, -1) : k === 'ArrowRight' ? store.step(kb, 1) : store.nearInRow(kb, k === 'ArrowUp' ? 1 : -1);
    if (n >= 0) { setKb(n); const dist = camera.position.distanceTo(new THREE.Vector3(store.x[n], store.floorY[n], store.z[n])); if (dist > 90) nxCam.zoomTo(new THREE.Vector3(store.x[n], store.floorY[n] + 0.5, store.z[n]), { stop: 30 }); } e.preventDefault();
  } else if (k === 'Enter' || k === ' ') { if (kb >= 0) { tapSeat(kb); e.preventDefault(); } }
  else if (k === 'v' || k === 'V') { const i = kb >= 0 ? kb : selection.list().at(-1); if (i != null && i >= 0) enterSeat(i); }
  else if (k === 'Escape') { setKb(-1); shell.setTip(-1); }
});

/* ── 2D accessible fallback (module loaded on demand) ── */
let fallback = null;
async function openFallback() {
  if (!fallback) { try { const [mod] = await Promise.all([import('./ui/fallback-2d.js'), import('./ui/fallback-2d.css')]); const host = document.createElement('div'); host.className = 'nx2d-host'; host.style.cssText = 'position:absolute;inset:0;z-index:15'; document.getElementById('nx-app').append(host);
      fallback = mod.createFallback2D({ root: host, store, selection, config, onSeatInfo: () => {}, onSeatView: i => { fallback.hide(); enterSeat(i); }, onClose: () => { fallback.hide(); needs = true; } }); } catch (err) { console.warn('fallback unavailable', err); shell.flash('Pianta 2D non ancora disponibile'); return; } }
  fallback.show();
}
if (!gl2) { openFallback(); }

/* ── render loop: on demand; adaptive resolution while moving, one sharp frame when settled ── */
let firstFrameAt = 0, directRender = false; const rec = { on: false, last: 0, frames: [] };
const frames = []; let lastT = performance.now(), slow = 0, fast = 0;
/* roof x-ray: when the camera is inside the stadium's neighbourhood the roof sheet fades out (trusses stay), so seats are never hidden behind a dark slab */
const roofMats = new Set(); let roofOpacity = 1;
let trussHidden = false;
/* truss: in the explore/zoom views the camera ends up INSIDE the roof structure (clutter); hide it there, keep it for the hero and for the seat view where it is part of the real view */
function updateTruss() { const d = Math.hypot(camera.position.x, camera.position.z), want = nxCam.mode !== 'seat' && camera.position.y < 80 && (trussHidden ? d < 160 : d < 140); if (want === trussHidden) return; trussHidden = want; for (const o of model.sets.occluders) if (/truss|TRUSS/.test(o.name)) o.visible = !trussHidden; }
let outsideHidden = false;
/* seat view: the outer shell, signage and the whole urban context are behind the stands / roof and contribute no visible pixel, but cost ~190k triangles of vertex work */
function updateOutside() { const want = nxCam.mode === 'seat' && viewSeat >= 0; if (want === outsideHidden) return; outsideHidden = want; for (const k of ['urban', 'facade', 'sign']) for (const o of model.sets[k]) o.visible = !want; }
function updateRoof() {
  if (!model) return; updateTruss(); updateOutside(); if (!roofMats.size) for (const o of model.sets.roof) for (const m of [].concat(o.material)) { m.transparent = true; roofMats.add(m); }
  const d = Math.hypot(camera.position.x, camera.position.z), f = 1 - THREE.MathUtils.smoothstep(d, 150, 215), target = 1 - f * 0.97; if (Math.abs(target - roofOpacity) < 0.004) return; roofOpacity = target;
  for (const m of roofMats) { m.opacity = roofOpacity; m.depthWrite = roofOpacity > 0.6; m.visible = roofOpacity > 0.02; }
}
let whereT = 0, whereKey = '';
/* "where am I": nearest seat under the screen centre while the view is zoomed in (orientation aid; the hero and the seat view have their own captions) */
function updateWhere(t) {
  if (t - whereT < 280) return; whereT = t; const d = camera.position.distanceTo(nxCam.controls.target);
  if (nxCam.mode === 'seat' || d > 95 || !interaction) { if (whereKey) { whereKey = ''; shell.setWhere(''); } return; }
  const r = picker.pickGrid(interaction.projectView(), innerWidth, innerHeight, innerWidth / 2, innerHeight / 2, { tolPx: 90, minHitPx: 2, filter: i => instances.visibleSeat(i), out: {} });   // orientation label only: no occlusion test, wide tolerance
  if (!r || r.index == null || r.index < 0 || r.kind === 'zoom') { if (whereKey) { whereKey = ''; shell.setWhere(''); } return; } const key = shell.where(r.index);
  if (key !== whereKey) { whereKey = key; shell.setWhere(key); }
}
function render() {
  updateWhere(performance.now()); updateRoof(); updateLamps(); renderer.info.reset();
  instances.update(camera, { lod0: nxCam.mode === 'seat' ? 5 : profile.lod0, lod1: nxCam.mode === 'seat' ? 22 : profile.lod1, lod2: nxCam.mode === 'seat' ? Math.min(profile.lod2, 50) : profile.lod2 });
  (composer && bloomPass && !directRender ? composer : { render: () => renderer.render(scene, camera) }).render();
}
/* MSAA only on the settled frame: during motion the render target has no multisampling (cost measured: MSAA×4 on the half-float target ≈ +3…7 ms/frame at 1440×900 on M1); one sharp frame follows 300 ms after the last movement. */
let aaNow = profile.msaa;
function markSized() { for (const p of posts.values()) if (p.composer === composer) p.key = sizeKey(); }
function setAA(n) { if (!composer || n === aaNow) return; aaNow = n; activatePost(n); }
function loop(t) {
  requestAnimationFrame(loop);
  const moving = nxCam.update(t) || nxCam.flying;
  if (moving) { needs = true; settleAt = t + 300; if (profile.msaa) setAA(0); if (nxCam.flying) shell.hideHint(); }
  else if (!needs && settleAt && t > settleAt && (dprNow !== dpr || aaNow !== profile.msaa)) needs = true;         // deliver the sharp settled frame
  if (!needs) return;
  const dt = t - lastT; lastT = t;
  if (moving && dt < 400) { frames.push(dt); if (frames.length > 240) frames.shift(); if (dt > 21) { slow++; fast = 0; } else if (dt < 12.5) { fast++; slow = 0; } else { slow = fast = 0; }
    if (slow > 18 && dprNow > 0.65) { dprNow = Math.max(0.65, dprNow * 0.86); renderer.setPixelRatio(dprNow); composer?.setPixelRatio(dprNow); composer?.setSize(innerWidth, innerHeight); markSized(); slow = 0; }
    else if (fast > 90 && dprNow < dpr) { dprNow = Math.min(dpr, dprNow * 1.12); renderer.setPixelRatio(dprNow); composer?.setPixelRatio(dprNow); composer?.setSize(innerWidth, innerHeight); markSized(); fast = 0; } }
  else if (!moving && t > settleAt) { if (dprNow !== dpr) { dprNow = dpr; renderer.setPixelRatio(dprNow); composer?.setPixelRatio(dprNow); composer?.setSize(innerWidth, innerHeight); markSized(); } if (aaNow !== profile.msaa) setAA(profile.msaa); settleAt = 0; }
  needs = moving; const c0 = performance.now(); render(); const c1 = performance.now(); if (!firstFrameAt) firstFrameAt = c1 - T0; if (rec.on) { rec.frames.push({ iv: rec.last ? c0 - rec.last : null, cpu: c1 - c0, settle: !moving && !rec.keepAll }); rec.last = c0; }
}
requestAnimationFrame(loop);
setTimeout(() => shell.hideHint(), 9000);
for (const ev of ['pointerdown', 'wheel']) canvas.addEventListener(ev, () => shell.hideHint(), { once: true, passive: true });

/* ── test / benchmark hook (never required by the app) ── */
window.__nx = { get scene() { return scene; }, get sight() { return sight; }, get bvh() { return bvhStats; }, get occluders() { return occluders; }, dbg: { get composer() { return composer; }, get bloom() { return bloomPass; }, get model() { return model; }, setSamples: n => { aaNow = n; activatePost(n); needs = true; }, setDirect: on => { directRender = on; needs = true; } }, rec, get firstFrameAt() { return firstFrameAt; }, focusSeat: (i, stop = 26) => i >= 0 && nxCam.zoomTo(new THREE.Vector3(store.x[i], store.floorY[i] + 0.5, store.z[i]), { stop }), store, selection, instances, nxCam, picker, grid, renderer, scene, camera, THREE, profile, get interaction() { return interaction; }, get model() { return model; }, get ready() { return model != null; }, get readyAt() { return readyAt; }, get dpr() { return dprNow; },
  render: () => { render(); }, requestRender: () => { needs = true; }, enterSeat, exitSeat, tapSeat, toggleSeat, analyzeView, seatStep, frameStats: () => { const s = [...frames].sort((a, b) => a - b); return { n: s.length, p50: s[Math.floor(s.length * 0.5)], p95: s[Math.floor(s.length * 0.95)], p99: s[Math.floor(s.length * 0.99)], max: s.at(-1) }; },
  info: () => ({ draw: renderer.info.render.calls, tri: renderer.info.render.triangles, programs: renderer.info.programs?.length, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, seats: instances.stats, dpr: dprNow, mode: nxCam.mode }),
  project: i => { const v = new THREE.Vector3(store.x[i], store.floorY[i] + 0.45, store.z[i]).project(camera); return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (0.5 - v.y * 0.5) * innerHeight, z: v.z }; },
  setBloom: s => { if (bloomPass) bloomPass.strength = s; needs = true; }, openFallback, shell };
