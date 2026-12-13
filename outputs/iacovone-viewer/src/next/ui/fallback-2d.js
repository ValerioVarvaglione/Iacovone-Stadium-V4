// NX · Accessible 2-D fallback: a plan on ONE <canvas> (all seats as coloured marks, no DOM node per seat) + a fully keyboard / screen-reader navigable panel
// (Settore → Anello → Fila → seat buttons). Used when WebGL2 is missing, when the user prefers reduced motion, or from the «Pianta 2D» button.
// Logic lives in fallback-2d-model.js (pure, tested). Orientation: north (+x) up, east (+z) right (see the model header). Styles: fallback-2d.css (classes nx2d-*).
//
//   const fb = createFallback2D({ root, store, selection, config: IACOVONE, onSeatInfo(i), onSeatView(i), onClose });   // onClose optional → shows a «Chiudi» button
//   fb.show(); fb.refresh() /* after inventory changes */; fb.hide(); fb.destroy(); fb.el
import { Status } from '../core/seat-store.js';
import * as M from './fallback-2d-model.js';

const COLORS = { bg: '#09172a', pitch: '#0f2a2c', pitchLine: '#1d4a47', available: '#e4edf7', sold: '#4a5b70', reserved: '#a98bf0', blocked: '#2c3846', held: '#e0903a', selected: '#ffb020', selectedRing: '#ffd27a', label: '#8fa6bd', row: '#7cc4ff' };
const DRAW_ORDER = [Status.BLOCKED, Status.SOLD, Status.HELD, Status.RESERVED, Status.AVAILABLE];
const STATUS_COLOR = { [Status.AVAILABLE]: COLORS.available, [Status.SOLD]: COLORS.sold, [Status.RESERVED]: COLORS.reserved, [Status.BLOCKED]: COLORS.blocked, [Status.HELD]: COLORS.held };
const reducedMotion = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const nf = new Intl.NumberFormat('it-IT');
const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2).toLowerCase(), v); else e.setAttribute(k, v === true ? '' : v); } for (const kid of kids.flat()) if (kid != null) e.append(kid); return e; };
let uid = 0;
const statusKey = st => ['available', 'sold', 'reserved', 'blocked', 'held'][st];

export function createFallback2D({ root, store, selection, config, onSeatInfo, onSeatView, onClose } = {}) {
  if (!root || !store || !selection) throw new Error('createFallback2D: root, store and selection are required');
  const id = `nx2d${++uid}`, max = selection.max ?? config?.maxSeats ?? 6;
  let index = M.buildIndex(store, config), buckets = M.bucketByStatus(store);
  const hitTester = M.createHitTester(store), limits0 = { pitch: M.seatPitch(store) };
  const anchors = M.sectorAnchors(store, config), pitch = M.pitchRect(store);
  const state = { visible: false, view: { cx: 0, cz: 0, scale: 2 }, fit: 2, limits: null, size: { w: 300, h: 300 }, dpr: 1, fitted: false, dirty: true, raf: 0, anim: null,
    cur: { sector: index.sectors[0].key, tier: index.sectors[0].tiers[0].key, lane: -1 }, inspected: -1, seatBtns: new Map(), rovingIdx: 0, hover: -1, destroyed: false };

  // ───────────────────────── DOM ─────────────────────────
  const live = h('div', { class: 'nx2d-sr', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
  const canvas = h('canvas', { class: 'nx2d-canvas', tabindex: '0', role: 'img', 'aria-describedby': `${id}-help`, 'aria-label': `Pianta dello stadio con tutti i ${nf.format(store.count)} posti. Nord in alto, est a destra.` });
  const hint = h('p', { class: 'nx2d-hint', id: `${id}-hint` });
  const tip = h('div', { class: 'nx2d-tip', 'aria-hidden': 'true', hidden: true });
  const help = h('p', { class: 'nx2d-sr', id: `${id}-help`, text: 'Per scegliere i posti da tastiera o con lo screen reader usa l’elenco Settore, Anello, Fila accanto alla pianta. Con la pianta attiva: frecce per spostarsi, più e meno per lo zoom, zero per vedere tutto.' });
  const mkBtn = (cls, label, text, fn) => h('button', { type: 'button', class: `nx2d-btn ${cls}`, 'aria-label': label, onClick: fn }, text);
  const zoomIn = mkBtn('nx2d-zoom', 'Ingrandisci la pianta', '+', () => zoomBy(1.6)), zoomOut = mkBtn('nx2d-zoom', 'Riduci la pianta', '−', () => zoomBy(1 / 1.6)), zoomFit = mkBtn('nx2d-zoom nx2d-zoom--fit', 'Mostra tutto lo stadio', 'Tutto', () => fitAll(true));
  const controls = h('div', { class: 'nx2d-controls', role: 'group', 'aria-label': 'Zoom della pianta' }, zoomIn, zoomOut, zoomFit);
  const compass = h('div', { class: 'nx2d-compass', 'aria-hidden': 'true' }, h('span', { class: 'nx2d-compass-n', text: 'N' }), h('span', { class: 'nx2d-compass-arrow', text: '↑' }));
  const legendItems = [[Status.AVAILABLE, 'Libero'], [Status.SOLD, 'Venduto'], [Status.RESERVED, 'Abbonati'], [Status.BLOCKED, 'Non vendibile'], [Status.HELD, 'Trattenuto'], ['selected', 'Scelto']];
  const legend = h('ul', { class: 'nx2d-legend', 'aria-label': 'Legenda dei posti' }, legendItems.map(([k, t]) => h('li', { class: `nx2d-leg nx2d-leg--${k === 'selected' ? 'selected' : statusKey(k)}` }, h('span', { class: 'nx2d-leg-glyph', 'aria-hidden': 'true', text: M.STATUS_GLYPH[k] }), h('span', { text: t }))));
  const stage = h('div', { class: 'nx2d-stage' }, canvas, hint, compass, controls, tip);
  const map = h('div', { class: 'nx2d-map' }, stage, legend);

  const selTitle = h('h3', { class: 'nx2d-h', id: `${id}-sel-h`, tabindex: '-1', text: 'I tuoi posti' });
  const selSummary = h('p', { class: 'nx2d-total' }), selList = h('ul', { class: 'nx2d-chosen', 'aria-labelledby': `${id}-sel-h` });
  const clearBtn = mkBtn('nx2d-btn--ghost', 'Svuota la selezione', 'Svuota', () => { selection.clear(); selTitle.focus(); });
  const selSection = h('section', { class: 'nx2d-card', 'aria-labelledby': `${id}-sel-h` }, h('div', { class: 'nx2d-card-head' }, selTitle, clearBtn), selSummary, selList);

  const mkSelect = (key, label) => { const sel = h('select', { class: 'nx2d-select', id: `${id}-${key}`, onChange: () => onPick(key, sel.value) }); return { sel, field: h('div', { class: 'nx2d-field' }, h('label', { for: `${id}-${key}`, text: label }), sel) }; };
  const fSector = mkSelect('sector', 'Settore'), fTier = mkSelect('tier', 'Anello'), fRow = mkSelect('row', 'Fila');
  const seatGroup = h('div', { class: 'nx2d-seats', role: 'group', onKeydown: onSeatKey }), seatNote = h('p', { class: 'nx2d-note' });
  const pickTitle = h('h3', { class: 'nx2d-h', id: `${id}-pick-h`, text: 'Scegli dall’elenco' });
  const pickSection = h('section', { class: 'nx2d-card', 'aria-labelledby': `${id}-pick-h` }, pickTitle, h('div', { class: 'nx2d-fields' }, fSector.field, fTier.field, fRow.field), seatNote, seatGroup);

  const detailTitle = h('h3', { class: 'nx2d-h', id: `${id}-det-h`, text: 'Posto attivo' }), detailBody = h('p', { class: 'nx2d-detail-text' }), detailActions = h('div', { class: 'nx2d-actions' });
  const detail = h('section', { class: 'nx2d-card', 'aria-labelledby': `${id}-det-h`, hidden: true }, detailTitle, detailBody, detailActions);

  const panel = h('div', { class: 'nx2d-panel' }, selSection, pickSection, detail);
  const closeBtn = onClose ? mkBtn('nx2d-btn--ghost nx2d-close', 'Chiudi la pianta 2D', 'Chiudi', () => onClose()) : null;
  const head = h('header', { class: 'nx2d-head' }, h('div', {}, h('h2', { class: 'nx2d-title', text: 'Pianta dello stadio' }), h('p', { class: 'nx2d-sub', text: `Scegli fino a ${max} posti, dalla pianta o dall’elenco.` })), closeBtn);
  const el = h('section', { class: 'nx2d', 'aria-label': 'Pianta 2D accessibile', hidden: true }, head, h('div', { class: 'nx2d-body' }, map, panel), live, help);
  root.append(el);
  const ctx = canvas.getContext('2d', { alpha: false });

  // ───────────────────────── announcements ─────────────────────────
  let flip = false;
  function say(text) { flip = !flip; live.textContent = text + (flip ? '' : ' '); }

  // ───────────────────────── canvas ─────────────────────────
  const dirty = () => { state.dirty = true; if (!state.raf && state.visible) state.raf = requestAnimationFrame(frame); };
  function frame(t) {
    state.raf = 0; if (state.destroyed || !state.visible) return;
    if (state.anim) { const a = state.anim, k = Math.min(1, (t - a.t0) / a.ms), e = 1 - Math.pow(1 - k, 3); state.view = { cx: a.from.cx + (a.to.cx - a.from.cx) * e, cz: a.from.cz + (a.to.cz - a.from.cz) * e, scale: a.from.scale * Math.pow(a.to.scale / a.from.scale, e) }; if (k >= 1) state.anim = null; state.dirty = true; updateHint(); }
    if (state.dirty) { state.dirty = false; draw(); }
    if (state.anim) state.raf = requestAnimationFrame(frame);
  }
  function setView(v, animate = false) {
    v = M.clampView(v, store.bounds);
    if (animate && !reducedMotion()) { state.anim = { from: state.view, to: v, t0: performance.now(), ms: 220 }; } else { state.anim = null; state.view = v; updateHint(); }
    dirty();
  }
  function resize() {
    const r = stage.getBoundingClientRect(); const w = Math.max(80, Math.round(r.width)), hh = Math.max(80, Math.round(r.height)), dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    if (w === state.size.w && hh === state.size.h && dpr === state.dpr && state.fitted) return;
    state.size = { w, h: hh }; state.dpr = dpr; canvas.width = Math.round(w * dpr); canvas.height = Math.round(hh * dpr);
    const fit = M.fitView(store.bounds, state.size, 26); const wasFit = !state.fitted || Math.abs(state.view.scale - state.fit) < 1e-6; state.fit = fit.scale; state.limits = M.zoomLimits(store, fit.scale);
    if (wasFit) { state.view = fit; state.fitted = true; } else state.view = { ...state.view, scale: M.clamp(state.view.scale, state.limits.min, state.limits.max) };
    updateHint(); dirty();
  }
  function fitAll(animate) { setView(M.fitView(store.bounds, state.size, 26), animate); }
  function zoomBy(f, px = state.size.w / 2, py = state.size.h / 2, animate = true) { setView(M.zoomAt(state.anim ? state.anim.to : state.view, state.size, px, py, f, state.limits), animate); }
  function updateHint() { const sel = state.limits && state.view.scale >= state.limits.selectScale; hint.textContent = sel ? 'Tocca un posto per sceglierlo o toglierlo.' : 'Tocca la pianta per avvicinarti, poi tocca un posto.'; }

  function draw() {
    const { w, h: hh } = state.size, v = state.view, pitchPx = limits0.pitch * v.scale, r = M.clamp(pitchPx * 0.4, 0.85, 9);
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.fillStyle = COLORS.bg; ctx.fillRect(0, 0, w, hh);
    const pr = [0, 0], box = M.worldBox(v, state.size), pad = 2;
    // pitch (estimated outline) + side labels
    if (pitch) { const a = M.project(v, state.size, pitch.x1, pitch.z0), b = M.project(v, state.size, pitch.x0, pitch.z1); ctx.fillStyle = COLORS.pitch; ctx.strokeStyle = COLORS.pitchLine; ctx.lineWidth = 1.5; ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); ctx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); }
    if (v.scale < state.limits.selectScale * 0.9) drawLabels(v);
    // seats, batched per state
    for (const st of DRAW_ORDER) {
      const list = buckets[st]; ctx.fillStyle = STATUS_COLOR[st]; ctx.strokeStyle = STATUS_COLOR[st];
      if (r < 2.1) { const s = Math.max(1.4, pitchPx * 0.8); for (let k = 0; k < list.length; k++) { const i = list[k], x = store.x[i], z = store.z[i]; if (x < box.x0 - pad || x > box.x1 + pad || z < box.z0 - pad || z > box.z1 + pad || selection.has(i)) continue; M.project(v, state.size, x, z, pr); ctx.fillRect(pr[0] - s / 2, pr[1] - s / 2, s, s); } continue; }
      ctx.beginPath(); ctx.lineWidth = Math.max(1.2, r * 0.4);
      for (let k = 0; k < list.length; k++) {
        const i = list[k], x = store.x[i], z = store.z[i]; if (x < box.x0 - pad || x > box.x1 + pad || z < box.z0 - pad || z > box.z1 + pad || selection.has(i)) continue; M.project(v, state.size, x, z, pr); const px = pr[0], py = pr[1];
        if (st === Status.AVAILABLE) { ctx.moveTo(px + r, py); ctx.arc(px, py, r, 0, 6.2832); }
        else if (st === Status.SOLD) ctx.rect(px - r * 0.85, py - r * 0.85, r * 1.7, r * 1.7);
        else if (st === Status.RESERVED) { ctx.moveTo(px, py - r * 1.2); ctx.lineTo(px + r * 1.2, py); ctx.lineTo(px, py + r * 1.2); ctx.lineTo(px - r * 1.2, py); ctx.closePath(); }
        else if (st === Status.HELD) { ctx.moveTo(px, py - r * 1.1); ctx.lineTo(px + r * 1.05, py + r * 0.85); ctx.lineTo(px - r * 1.05, py + r * 0.85); ctx.closePath(); }
        else { ctx.moveTo(px - r * 0.8, py - r * 0.8); ctx.lineTo(px + r * 0.8, py + r * 0.8); ctx.moveTo(px + r * 0.8, py - r * 0.8); ctx.lineTo(px - r * 0.8, py + r * 0.8); }
      }
      if (st === Status.BLOCKED) ctx.stroke(); else ctx.fill();
    }
    // active row highlight (links the list to the plan)
    const lane = state.cur.lane >= 0 ? index.laneInfo[state.cur.lane] : null;
    if (lane) { ctx.strokeStyle = COLORS.row; ctx.globalAlpha = 0.85; ctx.lineWidth = Math.max(2, r * 0.9); ctx.lineJoin = 'round'; ctx.beginPath(); let prev = -1; for (const i of lane.items) { M.project(v, state.size, store.x[i], store.z[i], pr); if (prev >= 0 && store.adjacent(prev, i)) ctx.lineTo(pr[0], pr[1]); else ctx.moveTo(pr[0], pr[1]); prev = i; } ctx.stroke(); ctx.globalAlpha = 1; }
    // selected seats on top: amber disc + ring + check (never colour alone)
    const rr = Math.max(4.5, r * 1.9);
    for (const i of selection.list()) {
      M.project(v, state.size, store.x[i], store.z[i], pr); ctx.fillStyle = COLORS.selected; ctx.strokeStyle = COLORS.selectedRing; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(pr[0], pr[1], Math.max(r, 2.2), 0, 6.2832); ctx.fill(); ctx.beginPath(); ctx.arc(pr[0], pr[1], rr, 0, 6.2832); ctx.stroke();
      if (r >= 5) { ctx.strokeStyle = '#2a1a00'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(pr[0] - r * 0.45, pr[1]); ctx.lineTo(pr[0] - r * 0.1, pr[1] + r * 0.4); ctx.lineTo(pr[0] + r * 0.5, pr[1] - r * 0.4); ctx.stroke(); }
    }
    if (state.inspected >= 0 && !selection.has(state.inspected)) { M.project(v, state.size, store.x[state.inspected], store.z[state.inspected], pr); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(pr[0], pr[1], Math.max(5.5, r * 1.9), 0, 6.2832); ctx.stroke(); ctx.setLineDash([]); }
    // seat numbers when seats are big enough to read
    if (pitchPx >= 26) { ctx.font = `600 ${Math.min(13, pitchPx * 0.36)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; for (const st of [Status.AVAILABLE]) { const list = buckets[st]; for (let k = 0; k < list.length; k++) { const i = list[k], x = store.x[i], z = store.z[i]; if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1 || selection.has(i)) continue; M.project(v, state.size, x, z, pr); ctx.fillStyle = '#12263b'; ctx.fillText(String(store.seatNo[i]), pr[0], pr[1] + 0.5); } } ctx.fillStyle = '#2a1a00'; for (const i of selection.list()) { M.project(v, state.size, store.x[i], store.z[i], pr); ctx.fillText(String(store.seatNo[i]), pr[0], pr[1] + 0.5); } }
  }
  function drawLabels(v) {
    ctx.fillStyle = COLORS.label; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const pr = [0, 0]; ctx.font = '700 12px "Barlow Condensed", "Arial Narrow", system-ui, sans-serif';
    for (const a of anchors) {
      const text = a.label.toUpperCase(), side = a.key === 'west' || a.key === 'east';
      const x = side ? 0 : (a.key === 'north' ? (pitch ? pitch.x1 - 9 : 40) : (pitch ? pitch.x0 + 9 : -40)), z = side ? (a.key === 'west' ? (pitch ? pitch.z0 + 8 : -30) : (pitch ? pitch.z1 - 8 : 30)) : 0;
      M.project(v, state.size, x, z, pr); ctx.save(); ctx.translate(pr[0], pr[1]); if (side) ctx.rotate(a.key === 'west' ? -Math.PI / 2 : Math.PI / 2); ctx.letterSpacing = '1px'; ctx.fillText(text, 0, 0); ctx.restore();
    }
  }

  // ───────────────────────── pointer / wheel / keyboard on the plan ─────────────────────────
  const pointers = new Map(); let gesture = null;
  const rel = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return; canvas.setPointerCapture?.(e.pointerId); const p = rel(e); pointers.set(e.pointerId, { ...p, sx: p.x, sy: p.y });
    state.anim = null; gesture = pointers.size === 2 ? { type: 'pinch', moved: true } : { type: 'one', moved: false }; hideTip();
  });
  canvas.addEventListener('pointermove', e => {
    const p = rel(e), cur = pointers.get(e.pointerId);
    if (!cur) { if (e.pointerType === 'mouse') hover(p.x, p.y); return; }
    if (pointers.size === 1) {
      const dx = p.x - cur.x, dy = p.y - cur.y; if (!gesture.moved && Math.hypot(p.x - cur.sx, p.y - cur.sy) < 6) return; gesture.moved = true; cur.x = p.x; cur.y = p.y;
      state.view = M.clampView(M.panBy(state.view, dx, dy), store.bounds); dirty();
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]; const d0 = Math.hypot(a.x - b.x, a.y - b.y), m0 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      cur.x = p.x; cur.y = p.y; const d1 = Math.hypot(a.x - b.x, a.y - b.y), m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      let v = M.panBy(state.view, m1.x - m0.x, m1.y - m0.y); if (d0 > 8) v = M.zoomAt(v, state.size, m1.x, m1.y, d1 / d0, state.limits); state.view = M.clampView(v, store.bounds); dirty();
    }
    updateHint();
  });
  const end = e => {
    const cur = pointers.get(e.pointerId); if (!cur) return; pointers.delete(e.pointerId);
    if (e.type === 'pointerup' && gesture && !gesture.moved && pointers.size === 0) tap(cur.x, cur.y);
    if (!pointers.size) gesture = null; else gesture = { type: 'one', moved: true };
  };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', () => hideTip());
  canvas.addEventListener('wheel', e => { e.preventDefault(); const p = rel(e); setView(M.zoomAt(state.view, state.size, p.x, p.y, Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0022), state.limits)); hideTip(); }, { passive: false });
  canvas.addEventListener('keydown', e => {
    const step = 48; let used = true;
    if (e.key === 'ArrowLeft') setView(M.panBy(state.view, step, 0)); else if (e.key === 'ArrowRight') setView(M.panBy(state.view, -step, 0)); else if (e.key === 'ArrowUp') setView(M.panBy(state.view, 0, step)); else if (e.key === 'ArrowDown') setView(M.panBy(state.view, 0, -step));
    else if (e.key === '+' || e.key === '=') zoomBy(1.4); else if (e.key === '-' || e.key === '_') zoomBy(1 / 1.4); else if (e.key === '0') fitAll(true); else used = false;
    if (used) e.preventDefault();
  });
  function tap(px, py) {
    if (state.view.scale < state.limits.selectScale) {   // seats are too small to tell apart: zoom towards the tap instead of guessing a seat
      const target = Math.max(state.limits.selectScale * 1.25, state.view.scale * 3); setView(M.zoomAt(state.view, state.size, px, py, Math.min(target / state.view.scale, state.limits.max / state.view.scale), state.limits), true); return;
    }
    const r = hitTester.hit(state.view, state.size, px, py); if (r.index < 0) return;
    inspect(r.index, { reveal: true, fromMap: true }); act(r.index);
  }
  function hover(px, py) {
    if (state.view.scale < state.limits.selectScale) return hideTip(); const r = hitTester.hit(state.view, state.size, px, py, 14);
    if (r.index < 0) return hideTip(); if (r.index !== state.hover) { state.hover = r.index; tip.textContent = M.seatSpeech(store, config, r.index, { selected: selection.has(r.index) }); }
    tip.hidden = false; const tw = tip.offsetWidth; tip.style.left = `${Math.min(Math.max(8, px + 14), state.size.w - tw - 8)}px`; tip.style.top = `${Math.max(8, py - 40)}px`;
  }
  function hideTip() { state.hover = -1; tip.hidden = true; }

  // ───────────────────────── actions (shared by map and list) ─────────────────────────
  /** toggle with feedback: refusals are announced with their reason */
  function act(i) {
    const res = selection.toggle(i);
    if (!res.ok) say(M.refusalAnnouncement(store, config, i, res, max));
    refreshDetail(); return res;
  }
  function inspect(i, { reveal = false, fromMap = false } = {}) {
    if (i < 0) return; const prev = state.inspected, changed = prev !== i; state.inspected = i; const loc = M.locate(index, store, i);
    if (loc && (loc.lane !== state.cur.lane || loc.sector !== state.cur.sector || loc.tier !== state.cur.tier)) { state.cur = { sector: loc.sector, tier: loc.tier, lane: loc.lane }; buildSelects(); buildSeats(); }
    else { paintSeat(prev); paintSeat(i); }
    const b = state.seatBtns.get(i); if (b) { for (const o of state.seatBtns.values()) o.tabIndex = -1; b.tabIndex = 0; if (reveal) b.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' }); }
    if (!fromMap) revealOnMap(i);
    refreshDetail(); dirty(); if (changed) onSeatInfo?.(i);
  }
  function revealOnMap(i) {
    if (!state.limits) return; const p = M.project(state.view, state.size, store.x[i], store.z[i]), m = 0.18;
    const inside = p[0] > state.size.w * m && p[0] < state.size.w * (1 - m) && p[1] > state.size.h * m && p[1] < state.size.h * (1 - m);
    if (state.view.scale < state.limits.selectScale || !inside) setView(M.viewOnSeat(state.view, store, i, state.limits.selectScale * 1.8), true);
  }

  // ───────────────────────── panel ─────────────────────────
  const fmtFrom = n => (n == null ? 'esaurito' : `da ${M.priceShort(n, config)}`);
  const opt = (value, text, selected) => h('option', { value, selected }, text);
  function buildSelects() {
    const { sector, tier, lane } = state.cur;
    fSector.sel.replaceChildren(...index.sectors.map(s => opt(s.key, `${s.label} · ${nf.format(s.free)} ${M.plural(s.free, 'libero', 'liberi')} · ${fmtFrom(s.minPrice)}`, s.key === sector)));
    const tiers = M.tiersOf(index, sector); fTier.sel.replaceChildren(...tiers.map(t => opt(t.key, `${t.label} · ${nf.format(t.free)} ${M.plural(t.free, 'libero', 'liberi')} · ${fmtFrom(t.minPrice)}`, t.key === tier)));
    const rows = M.rowsOf(index, sector, tier); fRow.sel.replaceChildren(...rows.map(r => opt(String(r.lane), `Fila ${r.rowNo} · ${r.free} ${M.plural(r.free, 'libero', 'liberi')} su ${r.total} · ${fmtFrom(r.minPrice)}`, r.lane === lane)));
  }
  function onPick(key, value) {
    const c = state.cur;
    if (key === 'sector') { c.sector = value; const tiers = M.tiersOf(index, value); if (!tiers.some(t => t.key === c.tier)) c.tier = tiers[0].key; const prevRow = c.lane >= 0 ? index.laneInfo[c.lane].row : 0; c.lane = pickRow(c.sector, c.tier, prevRow); }
    else if (key === 'tier') { c.tier = value; const prevRow = c.lane >= 0 ? index.laneInfo[c.lane].row : 0; c.lane = pickRow(c.sector, c.tier, prevRow); }
    else c.lane = Number(value);
    buildSelects(); buildSeats(); dirty(); say(`${seatGroup.getAttribute('aria-label')}. ${index.laneInfo[c.lane].total} posti nell\u2019elenco.`);
  }
  /** row with the same number if it has free seats, otherwise the nearest row that does, otherwise the same number */
  function pickRow(sector, tier, want) {
    const rows = M.rowsOf(index, sector, tier); if (!rows.length) return -1; const ok = rows.filter(r => r.free > 0); const pool = ok.length ? ok : rows;
    return pool.reduce((best, r) => Math.abs(r.row - want) < Math.abs(best.row - want) ? r : best, pool[0]).lane;
  }
  function groupLabel(r) { return `Fila ${r.rowNo}, ${index.sectorBy.get(r.sector).label}, ${M.lowerFirst(config?.tierLabel?.[r.tier] ?? r.tier)}: ${r.free} ${M.plural(r.free, 'posto libero', 'posti liberi')} su ${r.total}`; }
  function buildSeats() {
    if (state.cur.lane < 0) state.cur.lane = pickRow(state.cur.sector, state.cur.tier, 0);
    const r = index.laneInfo[state.cur.lane]; state.seatBtns.clear(); const kids = []; let prev = -1;
    seatGroup.setAttribute('aria-label', groupLabel(r)); seatNote.textContent = `${r.total} posti in fila ${r.rowNo}. Frecce sinistra e destra per scorrere, Invio per scegliere.`;
    const target = state.inspected >= 0 && store.laneOf[state.inspected] === r.lane ? state.inspected : (r.items.find(i => store.status[i] === Status.AVAILABLE) ?? r.items[0]);
    r.items.forEach((i, k) => {
      if (prev >= 0 && !store.adjacent(prev, i)) kids.push(h('span', { class: 'nx2d-gap', role: 'separator', 'aria-label': 'interruzione della fila', text: 'interruzione' }));
      const b = h('button', { type: 'button', class: 'nx2d-seat', 'data-i': String(i), tabindex: i === target ? '0' : '-1', onClick: () => { inspect(i, {}); act(i); }, onFocus: () => { state.rovingIdx = k; } },
        h('span', { class: 'nx2d-seat-no', text: String(store.seatNo[i]) }), h('span', { class: 'nx2d-seat-glyph', 'aria-hidden': 'true' }));
      state.seatBtns.set(i, b); kids.push(b); prev = i; paintSeat(i, b);
    });
    seatGroup.replaceChildren(...kids);
  }
  function paintSeat(i, b = state.seatBtns.get(i)) {
    if (!b) return; const sel = selection.has(i), st = store.status[i], limit = !sel && selection.size >= max && st === Status.AVAILABLE, reason = M.unavailableReason(store, i, { limitReached: limit, selected: sel });
    b.className = `nx2d-seat nx2d-seat--${sel ? 'selected' : statusKey(st)}${limit ? ' nx2d-seat--limit' : ''}${i === state.inspected ? ' nx2d-seat--active' : ''}`;
    b.setAttribute('aria-pressed', String(sel)); if (reason) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
    b.setAttribute('aria-label', reason && !sel ? `${M.seatShortSpeech(store, config, i, { withPrice: false })}${limit ? ', ' + reason : ''}` : M.seatShortSpeech(store, config, i, { selected: sel }));
    b.querySelector('.nx2d-seat-glyph').textContent = M.STATUS_GLYPH[sel ? 'selected' : st];
  }
  function onSeatKey(e) {
    const btns = [...state.seatBtns.values()]; if (!btns.length) return; const cur = btns.indexOf(document.activeElement); if (cur < 0) return; let n = cur;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = Math.min(btns.length - 1, cur + 1); else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = Math.max(0, cur - 1);
    else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = btns.length - 1; else if (e.key === 'PageDown') n = Math.min(btns.length - 1, cur + 10); else if (e.key === 'PageUp') n = Math.max(0, cur - 10); else return;
    e.preventDefault(); btns[cur].tabIndex = -1; btns[n].tabIndex = 0; btns[n].focus();
  }
  function renderChosen() {
    const list = selection.list(); const items = list.map((i, k) => {
      const view = onSeatView ? mkBtn('nx2d-btn--ghost nx2d-view', `Vista dal posto: ${M.seatSpeech(store, config, i, { selected: true, withPrice: false })}`, 'Vista', () => onSeatView(i)) : null;
      const rm = mkBtn('nx2d-btn--ghost nx2d-remove', `Rimuovi: ${M.seatSpeech(store, config, i, { selected: true, withPrice: false })}`, 'Rimuovi', () => { selection.remove(i); const rems = selList.querySelectorAll('.nx2d-remove'); (rems[Math.min(k, rems.length - 1)] ?? selTitle).focus(); });
      return h('li', { class: 'nx2d-chosen-item' }, h('span', { class: 'nx2d-chosen-text' }, h('strong', { text: index.sectorBy.get(store.sectorName(i)).label }), h('span', { text: `${M.lowerFirst(config?.tierLabel?.[store.tierName(i)] ?? '')}, fila ${store.row[i] + 1}, posto ${store.seatNo[i]}` })), h('span', { class: 'nx2d-chosen-price', text: M.priceShort(store.price[i], config) }), h('span', { class: 'nx2d-chosen-actions' }, view, rm));
    });
    selList.replaceChildren(...items); selList.hidden = !items.length;
    selSummary.textContent = list.length ? `${list.length} ${M.plural(list.length, 'posto', 'posti')} su ${max} · totale ${M.priceShort(selection.total(), config)}` : `Nessun posto scelto (massimo ${max}).`; clearBtn.hidden = !list.length;
  }
  function refreshDetail() {
    const i = state.inspected; detail.hidden = i < 0; if (i < 0) return; const sel = selection.has(i), st = store.status[i];
    detailBody.textContent = M.seatSpeech(store, config, i, { selected: sel });
    const limit = !sel && selection.size >= max && st === Status.AVAILABLE, reason = M.unavailableReason(store, i, { limitReached: limit, selected: sel });
    const toggle = h('button', { type: 'button', class: `nx2d-btn nx2d-btn--primary${reason ? ' is-off' : ''}`, 'aria-disabled': reason ? 'true' : null, onClick: () => act(i) }, sel ? 'Togli dalla selezione' : 'Aggiungi alla selezione');
    const why = reason ? h('p', { class: 'nx2d-why', text: st === Status.AVAILABLE ? `Non puoi aggiungerlo: ${reason}.` : `Non selezionabile: ${reason}.` }) : null;
    const view = onSeatView ? h('button', { type: 'button', class: 'nx2d-btn nx2d-btn--ghost', onClick: () => onSeatView(i) }, 'Vedi dalla poltrona') : null;
    detailActions.replaceChildren(...[toggle, view, why].filter(Boolean));
  }
  function repaintAll() { for (const [i, b] of state.seatBtns) paintSeat(i, b); renderChosen(); refreshDetail(); dirty(); }

  const unsub = selection.subscribe((list, change) => {
    repaintAll(); if (change?.type === 'clear' || change?.type === 'prune' || change?.type === 'restore') { /* counts of free seats are unchanged by selection */ }
    if (state.visible) say(M.changeAnnouncement(store, config, change, list, selection.total()));
  });

  // ───────────────────────── public API ─────────────────────────
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { if (state.visible) resize(); }) : null; ro?.observe(stage);
  const onWinResize = () => { if (state.visible) resize(); }; globalThis.addEventListener?.('resize', onWinResize);
  state.cur.lane = M.rowsOf(index, state.cur.sector, state.cur.tier).reduce((b, r) => r.free > b.free ? r : b).lane;   // start on the row with most free seats
  buildSelects(); buildSeats(); renderChosen(); updateHint();

  function show() {
    if (state.destroyed) return; el.hidden = false; state.visible = true; resize(); dirty();
    selection.prune?.(); repaintAll();
  }
  function hide() { state.visible = false; el.hidden = true; if (state.raf) { cancelAnimationFrame(state.raf); state.raf = 0; } hideTip(); }
  /** call after inventory/status changes (applyInventory): rebuilds counts, colour buckets and the list */
  function refresh() {
    M.refreshIndex(index, store); buckets = M.bucketByStatus(store); buildSelects(); buildSeats(); repaintAll();
  }
  function destroy() { state.destroyed = true; hide(); unsub(); ro?.disconnect(); globalThis.removeEventListener?.('resize', onWinResize); el.remove(); }
  return { show, hide, refresh, destroy, el, get visible() { return state.visible; }, inspect: i => inspect(i, { reveal: true }), get view() { return state.view; } };
}
