// Entry point. Owns the UI, the booking flow and the step state; the 3D scene (three.js, ~700 kB) is a separate, lazily loaded module (scene-3d.js).
// Consequence: the theme, the sector choice and the whole seat map work without the 3D scene (?scene=0, no WebGL, load error, "Continua senza 3D").
import './compat.js';      // R3: runtime API gaps of older phones (Array.at) before anything else runs
import './premium.css';
import { applyTheme, resolveTheme } from './theme/theme.js';
import { createSeatLayout, representativeSeat } from './seat-layout.js';
import { createSeatIndex, SECTOR_LABEL, TIER_LABEL, seatLabel } from './seat-map-model.js';
import { createDemoInventoryProvider, SeatStatus } from './inventory.js';
import { createSelection } from './selection.js';
import { createBookingUI } from './booking-ui.js';
import { createSheet } from './ui/sheet.js';
import { createSectorPlan } from './ui/sector-plan.js';
import { stepNumber as stepNumberOf, stepperState } from './ui/steps.js';
import { sectorFootprints } from './sector-geometry.js';
import { areaFootprint } from './areas.js';
import { config, buildContext } from './release-config.js';
import { diag, install as installDiagnostics, probeGL, mountPanel, report as diagReport } from './diagnostics.js';
import * as recovery from './recovery.js';

/* R3 boot: the EFFECTIVE configuration (release defaults + the overrides the build allows + the recovery level, release-config.js) replaces direct reads of location.search.
   The address bar is never rewritten. The recovery record lives in sessionStorage (recovery.js). */
installDiagnostics(); diag.mark('mainStart');
const storage = (() => { try { return window.sessionStorage; } catch { return null; } })();
const urlRecovery = new URLSearchParams(location.search).get('recovery');
const bootPlan = recovery.bootPlan(recovery.read(storage), { urlLevel: urlRecovery === null ? null : Number.parseInt(urlRecovery, 10) });
let record = bootPlan.record;
const cfg = config(location.search, buildContext(), { recoveryLevel: bootPlan.level });
const params = cfg.params;
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const app = $('#app'), viewport = $('#viewport');
const theme = applyTheme(resolveTheme(params.get('theme')));
$('[data-theme-title]').innerHTML = `${theme.stadium.line1}<br />${theme.stadium.line2}`;
$('#notice-line').textContent = `${theme.notice}. Dati © OpenStreetMap contributors.`;
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');

/* ───────────────────────── seat data (independent of the 3D model) ───────────────────────── */
const layout = createSeatLayout();
const seatIndex = createSeatIndex(layout);
const provider = createDemoInventoryProvider({ seats: layout });
const selection = createSelection({ provider, index: seatIndex });
if (bootPlan.restore && record.selection?.length) selection.replace(record.selection);      // R3: a recovery / retry reload keeps the seats chosen so far
const footprints = sectorFootprints(layout);
const freeCount = (sector, tier = null) => provider.summary({ sector, tier })[SeatStatus.AVAILABLE];

/* ───────────────────────── state ───────────────────────── */
const state = { step: 'explore', view: 'map', sector: null, seat: null, ring: 'L' };
let scene = null, sceneGo = null, sceneReady = false, flat = false, introHidden = false;
const viewKey = () => (state.step === 'seats' ? (state.view === 'preview' ? 'preview' : 'seats') : state.step === 'sector' && state.sector ? 'focus' : state.step);

/* ───────────────────────── sheet ───────────────────────── */
const sheetEl = $('#sheet');
const sheet = createSheet({
  app, root: sheetEl, grab: $('#sheet-grab'), head: $('#sheet-head'), body: $('#sheet-body'), foot: $('#sheet-foot'), appbar: $('.appbar'),
  onSettle: () => scene?.updateViewOffset(),
});
const SNAP_FOR = { explore: 'compact', sector: 'intermediate', focus: 'intermediate', preview: 'compact' };
/* The map needs the tall sheet; the area choice only does when there is no 3D model behind it to look at. */
const seatSnap = () => (booking.view === 'map' || (booking.view === 'area' && flat) ? 'expanded' : 'intermediate');

const booking = createBookingUI({
  root: sheetEl, toast: $('#toast'), index: seatIndex, provider, selection,
  callbacks: {
    preview: seat => go('seats', { sector: seat.sector, view: 'preview', seat }),
    canPreview: () => sceneReady,
    footerChanged: () => renderFooter(),
    viewChanged: () => { render(); sheet.snapTo(seatSnap()); scene?.updateViewOffset(); },
    tierChanged: tier => { state.ring = tier; updateRingCards(); },
    areaChanged: () => { renderFooter(); scene?.updateViewOffset(); },     // updateViewOffset also asks for a frame, which redraws the area outline
  },
});
window.__booking = { provider, selection, booking };

/* ───────────────────────── rendering ───────────────────────── */
const els = {
  eyebrow: $('#sheet-eyebrow'), title: $('#sheet-title'), back: $('#sheet-back'), demo: $('#demo-pill'), progress: $('.sheet-progress'),
  cta1: $('#cta-primary'), cta2: $('#cta-secondary'), chips: $('#sel-chips'), markers: $('#markers'), tools: $('#map-tools'),
  previewBar: $('#preview-bar'), previewId: $('#preview-id'), previewMeta: $('#preview-meta'), previewChips: $('#preview-chips'),
  hint: $('#hint'), info: $('#info'), infoBtn: $('#info-btn'), intro: $('#intro'), progressBar: $('#progress'), skip: $('#skip-3d'), overlay: $('#sector-overlay'),
};
const ARROW = '<svg aria-hidden="true"><use href="#i-arrow"/></svg>';
const PANE_OF = { explore: 'explore', sector: 'sector', focus: 'focus' };

/* The four steps are the same in the header stepper and in the panel ("Passo n di 4" + progress bar): see ui/steps.js. */
const stepNumber = (key = viewKey()) => stepNumberOf({ step: state.step, bookingView: booking.view, key });
function syncStepper(current) {
  const states = stepperState(current);
  $$('[data-step-btn]').forEach(button => {
    const st = states.find(s => s.key === button.dataset.stepBtn); if (!st) return;
    if (st.status === 'current') button.setAttribute('aria-current', 'step'); else button.removeAttribute('aria-current');
    if (st.status === 'done') button.dataset.done = 'true'; else button.removeAttribute('data-done');
    button.setAttribute('aria-label', st.aria);
  });
}
function headerFor(key) {
  if (key === 'explore') return { eyebrow: 'Passo 1 di 4', title: theme.stadium.name, back: false, demo: false };
  if (key === 'sector') return { eyebrow: 'Passo 2 di 4', title: 'Dove vuoi sederti?', back: !flat, demo: true };
  if (key === 'focus') return { eyebrow: 'Passo 2 di 4 · Anello', title: SECTOR_LABEL[state.sector], back: true, demo: true };
  return { ...booking.header(), back: true, demo: true };
}
function footerFor(key) {
  if (key === 'explore') return { primary: { label: 'Scegli il settore', arrow: true }, secondary: null, chips: [] };
  if (key === 'sector') return { primary: { label: 'Seleziona un settore', disabled: true }, secondary: null, chips: [] };
  if (key === 'focus') return { primary: { label: 'Scegli l’area', arrow: true }, secondary: { label: 'Altro settore' }, chips: [] };
  return booking.footer();
}
function renderChips(container, ids, { removable, current = null, attr }) {
  container.replaceChildren(...ids.map(id => {
    const seat = seatIndex.byId.get(id), chip = document.createElement('button');
    chip.type = 'button'; chip.className = 'chip-seat'; chip.dataset[attr] = id;
    chip.setAttribute('aria-label', removable ? `Rimuovi ${seatLabel(seat)}` : `Visuale da ${seatLabel(seat)}`);
    if (current === id) chip.setAttribute('aria-pressed', 'true');
    chip.innerHTML = `<span>F${seat.row + 1} · ${seat.index}</span>${removable ? '<svg aria-hidden="true"><use href="#i-x"/></svg>' : ''}`;
    return chip;
  }));
}
function renderFooter() {
  const key = viewKey();
  if (key === 'preview') return;
  const f = footerFor(key);
  els.cta1.innerHTML = `${f.primary.label}${f.primary.arrow ? ARROW : ''}`; els.cta1.disabled = !!f.primary.disabled;
  els.cta2.hidden = !f.secondary; if (f.secondary) { els.cta2.textContent = f.secondary.label; els.cta2.disabled = !!f.secondary.disabled; }
  const ids = f.chips ?? [];
  els.chips.hidden = ids.length === 0; if (ids.length) renderChips(els.chips, ids, { removable: f.removable, attr: 'remove' });
  els.chips.closest('.sheet-foot').dataset.selected = String(ids.length);
}
function renderPreviewBar() {
  const seat = state.seat; if (!seat) return;
  els.previewId.textContent = seatLabel(seat);
  els.previewMeta.textContent = `${SECTOR_LABEL[seat.sector]} · ${TIER_LABEL[seat.tier]}`;
  const ids = selection.ids(); if (!ids.includes(seat.id)) ids.unshift(seat.id);
  renderChips(els.previewChips, ids, { removable: false, current: seat.id, attr: 'previewSeat' });
  els.previewChips.hidden = ids.length < 2;
}
function updateRingCards() {
  $$('[data-ring]').forEach(card => card.setAttribute('aria-pressed', String(card.dataset.ring === state.ring)));
}
function render() {
  const key = viewKey();
  app.dataset.step = state.step; app.dataset.view = key;
  sheetEl.dataset.fit = key === 'seats' && booking.view === 'area' ? 'content' : '';
  const h = headerFor(key);
  els.eyebrow.textContent = h.eyebrow; els.title.textContent = h.title; els.back.hidden = !h.back; els.demo.hidden = !h.demo;
  const stepNo = stepNumber(key);
  els.progress.dataset.step = String(stepNo);
  const paneName = key === 'seats' ? booking.view : PANE_OF[key];
  $$('#sheet [data-pane]').forEach(pane => { pane.hidden = pane.dataset.pane !== paneName; });
  syncStepper(stepNo);
  $$('.sector-card').forEach(card => card.setAttribute('aria-pressed', String(card.dataset.sector === state.sector)));
  $$('.marker').forEach(marker => marker.setAttribute('aria-pressed', String(marker.dataset.sector === state.sector)));
  plan?.select(state.sector);
  els.markers.classList.toggle('on', key === 'sector' && sceneReady);
  els.tools.hidden = !(key === 'explore' || key === 'sector' || key === 'focus') || flat;
  sheet.setHidden(key === 'preview');
  els.previewBar.hidden = key !== 'preview';
  if (key === 'preview') renderPreviewBar();
  overlayActive = sceneReady && (key === 'sector' || key === 'focus' || (key === 'seats' && booking.view === 'area'));
  if (!overlayActive) hideOverlay();
  if (key === 'focus') { $('#focus-copy').textContent = `${SECTOR_LABEL[state.sector]}: scegli l’anello. Nel passo dopo sceglierai una zona (area) del settore e solo allora vedrai i posti.`; }
  renderFooter();
}
function refreshCounts() {
  for (const sector of Object.keys(SECTOR_LABEL)) { const node = $(`[data-free="${sector}"]`); node.textContent = `${freeCount(sector).toLocaleString('it-IT')} posti liberi`; }
  if (state.sector) for (const tier of ['L', 'U']) $(`[data-free-ring="${tier}"]`).textContent = `${freeCount(state.sector, tier).toLocaleString('it-IT')} posti liberi`;
  plan?.refreshCounts();
}

/* A step changed (called by the 3D scene after it planned the camera, or by flatGo when there is no scene). */
function onStep({ step, view, sector, seat, opts = {}, previous }) {
  const wasSeatStep = state.step === 'seats';                  // the area step is entered from the ring choice, not when coming back from a seat preview
  state.step = step; state.view = view; state.sector = step === 'explore' ? null : sector; if (seat) state.seat = seat;
  const key = viewKey();
  if (key === 'seats') {
    const keep = wasSeatStep && booking.sector === sector && booking.view !== 'done';
    booking.open(sector, { view: opts.bookingView ?? (keep ? booking.view : 'area'), tier: state.ring });
  }
  refreshCounts();
  render();
  if (key !== 'preview') sheet.snapTo(key === 'seats' ? seatSnap() : SNAP_FOR[key], { instant: opts.instant });
  scene?.updateViewOffset();
  void previous;
}

/* ───────────────────────── step machine front door ───────────────────────── */
function go(next, opts = {}) {
  if (next === 'seat') { next = 'seats'; opts = { view: 'preview', ...opts }; }
  if (sceneReady && sceneGo) { sceneGo(next, opts); return; }
  flatGo(next, opts);
}
/* No 3D scene: same states, no camera. */
function flatGo(next, opts = {}) {
  if (!flat) return;                                           // still loading the model: the loading screen covers the UI
  if (next === 'explore') next = 'sector';
  if (next === 'seats' && !(opts.sector ?? opts.seat?.sector ?? state.sector)) next = 'sector';
  const previous = state.step, sector = next === 'sector' ? opts.sector ?? null : opts.sector ?? opts.seat?.sector ?? state.sector;
  onStep({ step: next, view: next === 'seats' ? (opts.view === 'preview' ? 'map' : opts.view ?? 'map') : 'map', sector, seat: null, opts, previous });
}

/* ───────────────────────── 3D bridge ───────────────────────── */
const ANCHORS = { west: [0, 13, -53], east: [0, 13, 53], north: [71, 13, 0], south: [-71, 13, 0] };
const markerEls = $$('.marker'), NS = 'http://www.w3.org/2000/svg';
const polys = {}; let ringPoly = null, overlayActive = false, tmp = null, tmp2 = null;
for (const sector of Object.keys(ANCHORS)) { const p = document.createElementNS(NS, 'polygon'); p.dataset.sector = sector; els.overlay.append(p); polys[sector] = p; }
ringPoly = document.createElementNS(NS, 'polygon'); ringPoly.setAttribute('class', 'ring'); els.overlay.append(ringPoly);
const areaPoly = document.createElementNS(NS, 'polygon'); areaPoly.setAttribute('class', 'area'); els.overlay.append(areaPoly);
function hideOverlay() { for (const p of Object.values(polys)) p.removeAttribute('points'); ringPoly.removeAttribute('points'); areaPoly.removeAttribute('points'); }
function projectPoints(points, y, camera, w, h, heights = null) {            // heights: y of every vertex (the rows rise with the rake: a flat plane floats off them)
  const out = [];
  points.forEach(([x, z], i) => { tmp.set(x, heights?.[i] ?? y, z).project(camera); out.push(`${((tmp.x + 1) / 2 * w).toFixed(1)},${((1 - tmp.y) / 2 * h).toFixed(1)}`); });
  return out.join(' ');
}
const needle = $('#compass-needle');
function onFrame({ camera, width, height }) {
  if (!scene) return;
  tmp ??= new scene.THREE.Vector3(); tmp2 ??= new scene.THREE.Vector3();
  const key = viewKey();
  if (key === 'sector') {
    for (const el of markerEls) {
      tmp.set(...ANCHORS[el.dataset.sector]).project(camera);
      const visible = tmp.z < 1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05;
      el.style.visibility = visible ? 'visible' : 'hidden';
      const half = (el.offsetWidth || 120) / 2 + 6;                                    // keep the whole label on screen even when the stand sits at the frame edge
      const x = Math.min(width - half, Math.max(half, (tmp.x + 1) / 2 * width)), y = (1 - tmp.y) / 2 * height;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    }
  }
  if (overlayActive) {
    els.overlay.setAttribute('viewBox', `0 0 ${width} ${height}`);
    for (const [sector, p] of Object.entries(polys)) {
      const show = key === 'sector';
      if (show) { p.setAttribute('points', projectPoints(footprints[sector].all.points, footprints[sector].all.y, camera, width, height, footprints[sector].all.heights)); p.classList.toggle('on', sector === state.sector); }
      else p.removeAttribute('points');
    }
    if (key === 'focus' || key === 'seats') { const fp = footprints[state.sector][state.ring]; ringPoly.setAttribute('points', projectPoints(fp.points, fp.y, camera, width, height, fp.heights)); ringPoly.classList.toggle('dim', key === 'seats'); }
    else ringPoly.removeAttribute('points');
    const area = key === 'seats' && booking.view === 'area' ? booking.area : null;
    if (area) { const fp = areaFootprint(area, seatIndex); areaPoly.setAttribute('points', projectPoints(fp.points, fp.y, camera, width, height, fp.heights)); }
    else areaPoly.removeAttribute('points');
  }
  if (!els.tools.hidden) {                       // north = +x: the needle follows the live camera (screen angle of the +x axis)
    tmp.set(0, 0, 0).project(camera); tmp2.set(30, 0, 0).project(camera);
    const dx = (tmp2.x - tmp.x) * width / 2, dy = (tmp2.y - tmp.y) * height / 2;
    needle.style.transform = `rotate(${(Math.atan2(dx, dy) * 180 / Math.PI).toFixed(1)}deg)`;
  }
}
const host = {
  app, viewport, params,
  layout: () => sheet.layout(),
  onStep, onFrame,
  onProgress: fraction => { els.progressBar.style.width = `${Math.round(fraction * 100)}%`; },
  config: cfg,
  heartbeat() { lastBytesAt = performance.now(); },
  onLoaded() {
    if (flat) return;                                         // the user left the 3D mode while the model was still preparing
    diag.mark('hostLoaded'); clearInterval(watchdog); recordStatus('ok', { lastGood: cfg.recoveryLevel, attempts: 0, staleReloaded: false, causes: [] });
    sceneReady = true; app.dataset.scene = '3d'; els.skip.hidden = true;
    scene.setSelection(selection.seats());
    render();
    if (bootPlan.restore && record.sector && !restoredSector) { restoredSector = true; go('sector', { sector: record.sector, instant: true }); }      // R3: back where the recovery reload interrupted
  },
  onError(error, stage = 'glb') { console.error(error); sceneFailed(recovery.classify(error, stage), error, stage); },
  hideIntro() { introHidden = true; els.intro.classList.add('done'); },
  hideHint() { els.hint.classList.add('gone'); },
  pickSector: sector => go('sector', { sector }),
  pickSeat(seat, key) {
    const own = seatIndex.byId.get(seat.id);
    if (key === 'focus') { go('seats', { sector: seat.sector }); booking.focusSeat(own); return; }
    booking.focusSeat(own);
    const result = selection.toggle(own.id); if (!result.ok) booking.say('Questo posto non è disponibile.');
  },
  representative: sector => representativeSeat(layout, sector),
};

/* ───────────────────────── flat mode (no 3D) ───────────────────────── */
let plan = null;
/* ── R3: failure handling + recovery (recovery.js decides, this file executes) ── */
let lastBytesAt = performance.now(), watchdog = null, recovering = false, debugPanel = null, restoredSector = false;
function recordStatus(status, patch = {}) { record = { ...record, ...patch, status, level: patch.level ?? record.level }; recovery.write(storage, record); }
const persistSelection = () => { if (record.status === 'loading') recovery.write(storage, { ...record, selection: selection.ids(), sector: state.sector }); };   // a tab killed by the OS leaves no error: the record keeps the seats
/** a failure of the 3D scene: retry simplified (reload), or fall back to 2D with the exact cause on record */
function sceneFailed(cause, error, stage) {
  if (flat || recovering) return;
  clearInterval(watchdog);
  const message = String(error?.message ?? error ?? cause);
  diag.recovery({ lastFailure: { cause, stage, message: message.slice(0, 200), level: cfg.recoveryLevel } });
  const decision = recovery.decide({ cause, record });
  if (decision.action === 'reload') {
    const next = recovery.beforeReload(record, decision, { cause, selection: selection.ids(), sector: state.sector });
    if (recovery.write(storage, next)) {                 // without a working sessionStorage a reload could not remember its level: never loop
      recovering = true; record = next; diag.recovery({ decision });
      const sub = $('#intro .sub'); if (sub) sub.textContent = decision.plain ? 'Aggiorno la pagina…' : 'Provo una versione 3D più leggera per il tuo dispositivo…';
      els.skip.hidden = true; els.progressBar.style.width = '4%';
      setTimeout(() => location.reload(), 250); return;
    }
    diag.note('sessionStorage unavailable: recovery reload skipped');
  }
  recordStatus('failed');
  enterFlat(`${recovery.CAUSE_TEXT[cause] ?? 'La vista 3D non è disponibile.'} Puoi comunque scegliere settore e posti.`, { cause, message, stage, level: cfg.recoveryLevel, decision: decision.why });
}
/** "Riprova 3D": reloads with the seats kept; one new cycle of recovery attempts (never automatic and endless) */
function retry3D(voluntary) {
  const next = recovery.manualRetry(record, { selection: selection.ids(), sector: state.sector, voluntary });
  recovery.write(storage, next); location.reload();
}
function showRetryBanner(info) {
  if (cfg.flat || info?.cause === 'no-webgl2') return;                  // ?scene=0 is a choice; without WebGL2 a retry cannot help
  const bar = document.createElement('div'); bar.id = 'retry3d'; bar.setAttribute('role', 'status');
  bar.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 66px);z-index:40;max-width:min(94vw,520px);display:flex;gap:10px;align-items:center;padding:8px 8px 8px 14px;border-radius:14px;background:rgba(18,47,78,.95);color:#fff;font:600 13px/1.3 system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.28)';
  const text = document.createElement('span'); text.textContent = 'Vista 2D attiva.'; text.style.whiteSpace = 'nowrap';
  const button = document.createElement('button'); button.type = 'button'; button.textContent = 'Riprova 3D'; button.id = 'retry3d-btn';
  button.style.cssText = 'font:700 13px system-ui,sans-serif;padding:8px 12px;border-radius:10px;border:0;background:#fff;color:#122f4e;cursor:pointer;min-height:36px;white-space:nowrap';
  button.addEventListener('click', () => retry3D(info?.cause === 'voluntary'));
  bar.append(text, button); app.append(bar);
}
function enterFlat(message, info = null) {
  if (flat) return;
  if (info) diag.fallback({ cause: info.cause, message: info.message ?? message, stage: info.stage ?? null, level: info.level ?? cfg.recoveryLevel, decision: info.decision ?? null });
  flat = true; sceneReady = false; scene = null; sceneGo = null; clearInterval(watchdog);
  app.dataset.scene = 'flat';
  host.hideIntro(); els.skip.hidden = true;
  viewport.hidden = true;
  const planHost = document.createElement('div'); planHost.id = 'plan'; app.insertBefore(planHost, $('.appbar'));
  plan = createSectorPlan({ host: planHost, seats: layout, onPick: sector => go('sector', { sector }), freeCount: sector => freeCount(sector) });
  $('#tod').hidden = true; els.markers.hidden = true;
  state.step = 'explore'; flatGo('sector', bootPlan.restore && record.sector ? { sector: record.sector } : {});
  if (message) booking.say(message);
  showRetryBanner(info); debugPanel?.refresh();
}

/* ───────────────────────── interaction ───────────────────────── */
$$('[data-step-btn]').forEach(button => button.addEventListener('click', () => {
  const target = button.dataset.stepBtn;
  if (target === 'area' || target === 'seats') {
    if (!state.sector) { go('sector'); booking.say('Scegli prima un settore.'); return; }
    // 3 = area choice; 4 = the seat map of the area already chosen (without one, the area choice comes first)
    const needArea = target === 'seats' && !(booking.sector === state.sector && booking.area);
    go('seats', { sector: state.sector, bookingView: target === 'area' || needArea ? 'area' : 'map' });
    if (needArea) booking.say('Scegli prima un’area.');
  }
  else if (target === 'sector') go('sector'); else go('explore');
}));
els.cta1.addEventListener('click', () => {
  const key = viewKey();
  if (key === 'explore') go('sector'); else if (key === 'focus') go('seats', { sector: state.sector }); else if (key === 'seats') booking.primary();
});
els.cta2.addEventListener('click', () => {
  const key = viewKey();
  if (key === 'focus') go('sector'); else if (key === 'seats') booking.secondary();
});
els.back.addEventListener('click', () => {
  const key = viewKey();
  if (key === 'sector') go('explore'); else if (key === 'focus') go('sector'); else if (key === 'seats' && !booking.back()) go('sector', { sector: state.sector });
});
$$('.sector-card, .marker').forEach(el => el.addEventListener('click', () => go('sector', { sector: el.dataset.sector })));
$$('[data-ring]').forEach(card => card.addEventListener('click', () => { state.ring = card.dataset.ring; updateRingCards(); if (viewKey() === 'focus') scene?.updateViewOffset(); }));
$('#reset-view').addEventListener('click', () => {
  const key = viewKey();
  if (key === 'explore') go('explore', { force: true }); else go('sector', { sector: state.sector, force: true });
});
/* leaving the seat preview returns to where it was opened from (the seat map, or the summary); never to the area choice */
const leavePreview = () => go('seats', { sector: state.sector, view: 'map', bookingView: booking.view === 'summary' ? 'summary' : 'map' });
$('#preview-back').addEventListener('click', leavePreview);
els.previewBar.addEventListener('click', event => { const chip = event.target.closest('[data-preview-seat]'); if (chip && scene) { const seat = seatIndex.byId.get(chip.dataset.previewSeat); state.seat = seat; scene.switchPreviewSeat(seat); renderPreviewBar(); } });
els.chips.addEventListener('click', event => { const chip = event.target.closest('[data-remove]'); if (chip) selection.toggle(chip.dataset.remove); });
sheetEl.addEventListener('click', event => { const remove = event.target.closest('#summary-list [data-remove]'); if (remove) selection.toggle(remove.dataset.remove); });
$('#tod').addEventListener('click', event => {
  const night = app.dataset.tod !== 'night';
  app.dataset.tod = night ? 'night' : 'day'; scene?.setTodTarget(night ? 1 : 0);
  event.currentTarget.setAttribute('aria-pressed', String(night));
  event.currentTarget.setAttribute('aria-label', night ? 'Passa alla vista diurna' : 'Passa alla vista notturna');
});
const toggleInfo = open => { els.info.hidden = !open; els.infoBtn.setAttribute('aria-expanded', String(open)); if (open) $('#info-close').focus(); else els.infoBtn.focus(); };
els.infoBtn.addEventListener('click', () => toggleInfo(els.info.hidden));
$('#info-close').addEventListener('click', () => toggleInfo(false));
els.intro.addEventListener('click', event => { if (!event.target.closest('button')) scene?.skipIntro(); });
els.skip.addEventListener('click', () => { recordStatus('failed'); enterFlat('Anteprima 3D saltata: scegli settore e posti dalla mappa.', { cause: 'voluntary', message: 'user pressed Continua senza 3D', stage: 'loading', level: cfg.recoveryLevel }); });
selection.subscribe(() => { renderFooter(); scene?.setSelection(selection.seats()); if (viewKey() === 'preview') renderPreviewBar(); });
selection.subscribe(persistSelection);      // R3: while loading, the record keeps the seats (a tab killed by the OS leaves no error)
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    if (!els.info.hidden) { toggleInfo(false); return; }
    const key = viewKey();
    if (key === 'preview') leavePreview();
    else if (key === 'seats') { if (!booking.back()) go('sector', { sector: state.sector }); }
    else if (key === 'focus') go('sector'); else if (key === 'sector' && !flat) go('explore');
  } else if (event.key.toLowerCase() === 'd' && !event.metaKey && !event.ctrlKey && !/input|textarea/i.test(event.target.tagName) && !event.target.closest?.('#sheet')) {
    const panel = $('#debug-panel'); panel.hidden = !panel.hidden;
  }
});

/* ───────────────────────── debug / test hooks ───────────────────────── */
window.__iacovone = {
  go, seek: (next, opts = {}) => go(next, { ...opts, instant: true }),
  state: () => ({ step: state.step, sectorFocus: state.sector, view: state.view, seat: state.seat?.id ?? null, selected: selection.ids(), loaded: sceneReady || flat, flat, sheet: sheet.snap, introDone: introHidden }),
  seats: () => null, theme, sheet,
  finishIntro: () => {}, setTod: () => {}, diagnostics: () => ({}),
};

/* ───────────────────────── boot ───────────────────────── */
refreshCounts(); render();
sheet.snapTo('compact', { instant: true });
window.__r3 = { cfg, diag, record: () => record, report: () => diagReport((() => { try { return window.__iacovone?.report?.() ?? null; } catch { return null; } })()) };      // test / support hook (read-only)
if (cfg.debug) debugPanel = mountPanel();                  // ?debug=1: the "Copia report JSON" button exists in 2D mode too (the scene's own overlay never runs there)
const gl = probeGL(); diag.mark('glProbed');                // capabilities from a throw-away context (released at once); three.js needs WebGL2: WebGL1 alone is NOT enough
diag.recovery({ level: cfg.recoveryLevel, crashSuspected: bootPlan.crashSuspected, restored: bootPlan.restore, attemptsSoFar: record.attempts, causes: record.causes });
if (cfg.recoveryLevel > 0) { const sub = $('#intro .sub'); if (sub) sub.textContent = 'Versione 3D alleggerita per il tuo dispositivo.'; }
if (cfg.flat) enterFlat(undefined, { cause: 'scene-off', message: '?scene=0', level: cfg.recoveryLevel });
else if (!gl.webgl2) { recordStatus('failed'); enterFlat(recovery.CAUSE_TEXT['no-webgl2'], { cause: 'no-webgl2', message: gl.webgl1 ? 'only WebGL1 available' : (gl.error ?? 'getContext(webgl2) returned null'), level: cfg.recoveryLevel }); }
else if (gl.wasm === false) { recordStatus('failed'); enterFlat(recovery.CAUSE_TEXT['no-wasm'], { cause: 'no-wasm', message: 'WebAssembly is not available (Meshopt-compressed GLB cannot be decoded)', level: cfg.recoveryLevel }); }
else {
  recordStatus('loading', { level: cfg.recoveryLevel, selection: selection.ids(), sector: state.sector });
  addEventListener('pagehide', () => { if (record.status === 'loading' && !flat) recordStatus('left'); });         // a user who leaves is not a crash
  // slow connection: the model is ~10 MB. Say so and keep the 2D path available but not tempting: the button used to appear after 6 s, i.e. on almost every phone connection.
  setTimeout(() => { if (!sceneReady && !flat) { const sub = $('#intro .sub'); if (sub && !recovering) sub.textContent = 'Sto scaricando il modello 3D (circa 10 MB): su rete mobile può richiedere qualche istante.'; } }, 6000);
  setTimeout(() => { if (!sceneReady && !flat && !recovering) els.skip.hidden = false; }, 20000);
  watchdog = setInterval(() => {                           // never an automatic 2D switch while bytes keep arriving
    const m = diag.state.marks, now = performance.now();
    if (m.modelDownloaded && !sceneReady && now - m.modelDownloaded > 45000) sceneFailed('processing-timeout', new Error('model downloaded but the scene was not ready after 45 s'), 'prepare');
    else if (!m.modelDownloaded && m.modelRequested && now - lastBytesAt > 30000 && els.skip.hidden) { els.skip.hidden = false; diag.note('no bytes for 30 s: connection stalled'); }
  }, 2000);
  (async () => {
    let module; try { module = await import('./scene-3d.js'); } catch (error) { console.error(error); return sceneFailed('import', error, 'import'); }
    diag.mark('sceneImported');
    let api; try { api = await module.startScene(host); } catch (error) { console.error(error); return sceneFailed(recovery.classify(error, 'startScene'), error, 'startScene'); }
    if (flat || recovering) return;
    scene = api; sceneGo = api.go;
    const sceneState = api.state;
    Object.assign(api, { go, state: () => ({ ...sceneState(), selected: selection.ids(), flat: false, sheet: sheet.snap }), theme, sheet });
    window.__iacovone = api;
    if (api.state().loaded && !sceneReady) host.onLoaded();
  })();
}
