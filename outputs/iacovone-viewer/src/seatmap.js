// Interactive SVG map of one sector tier: zoom (wheel, buttons, pinch), pan (drag), multi-select,
// roving-tabindex keyboard navigation. It paints availability but never changes it.
import { buildSectorMap, CELL, seatLabel } from './seat-map-model.js';
import { STATUS_LABEL, SeatStatus } from './inventory.js';

const NS = 'http://www.w3.org/2000/svg';
const CLASS = { AVAILABLE: 'a', SUBSCRIBER_RESERVED: 'u', SOLD: 's', BLOCKED: 'b', HELD: 'h' };
const el = (name, attrs = {}) => { const node = document.createElementNS(NS, name); for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v); return node; };

/* Touch target rule: a seat is selected directly only when its pitch is at least COMFORT_PITCH CSS px (one seat ≈ 0.9 m wide, row spacing 1.5× the pitch, so the
   effective target is ≥ 44 × 66 px). Below that, a tap does not guess: it zooms to the comfortable scale around the tap and the next tap selects. */
export const COMFORT_PITCH = 44, DIRECT_PITCH = 40, MOUSE_PITCH = 14;   // a mouse pointer is precise: it may select from 14 px per seat

export function createSeatMap({ host, index, provider, selection, onFocusSeat, onReject, onZoomAssist }) {
  host.classList.add('seatmap');
  host.innerHTML = `
    <svg class="map-svg" role="group" aria-label="Mappa dei posti del settore"></svg>
    <div class="row-rail" aria-hidden="true"></div>
    <div class="pitch-tag" aria-hidden="true"><svg viewBox="0 0 24 24"><use href="#i-arrow"/></svg>Verso il campo</div>
    <div class="map-zoom" role="group" aria-label="Zoom della mappa">
      <button type="button" class="icon-btn" data-zoom="in" aria-label="Ingrandisci"><svg aria-hidden="true"><use href="#i-plus"/></svg></button>
      <button type="button" class="icon-btn" data-zoom="out" aria-label="Riduci"><svg aria-hidden="true"><use href="#i-minus"/></svg></button>
      <button type="button" class="icon-btn" data-zoom="fit" aria-label="Mostra tutto il settore"><svg aria-hidden="true"><use href="#i-fit"/></svg></button>
    </div>`;
  const svg = host.querySelector('.map-svg'), rail = host.querySelector('.row-rail');
  const defs = el('defs');
  const rowLayer = el('g', { class: 'map-rows' }), cellLayer = el('g', { class: 'map-cells' });
  svg.append(defs, rowLayer, cellLayer);

  let map = null, rects = new Map(), rowsByY = [], bounds = null, vb = { x: 0, y: 0, w: 100, h: 100 };
  let onlyAvailable = false, activeId = null;
  const pointers = new Map();
  let drag = null, pinch = null;

  const pitchPx = () => (svg.clientWidth || 360) / vb.w * CELL.pitch;
  const widthForPitch = px => (svg.clientWidth || 360) * CELL.pitch / px;
  const aspect = () => (svg.clientHeight || 300) / (svg.clientWidth || 400);
  const clampView = () => {
    const maxW = bounds.w * 1.08, minW = 50;
    vb.w = Math.min(maxW, Math.max(minW, vb.w)); vb.h = vb.w * aspect();
    const slackX = bounds.w * 0.08, slackY = bounds.h * 0.12;
    vb.x = Math.min(bounds.x + bounds.w + slackX - vb.w * 0.25, Math.max(bounds.x - slackX - vb.w * 0.75, vb.x));
    vb.y = Math.min(bounds.y + bounds.h + slackY - vb.h * 0.25, Math.max(bounds.y - slackY - vb.h * 0.75, vb.y));
  };
  let railEls = [];
  const apply = () => {
    clampView(); svg.setAttribute('viewBox', `${vb.x.toFixed(1)} ${vb.y.toFixed(1)} ${vb.w.toFixed(1)} ${vb.h.toFixed(1)}`); host.dataset.zoom = (bounds.w / vb.w).toFixed(2); host.dataset.comfort = pitchPx() >= DIRECT_PITCH ? 'yes' : 'no';
    const H = svg.clientHeight || 1;                       // row numbers stay at the left edge while the map pans
    railEls.forEach(({ node, y }) => { const top = (y - vb.y) / vb.h * H; node.style.transform = `translateY(${top.toFixed(1)}px) translateY(-50%)`; node.style.visibility = top > 4 && top < H - 4 ? 'visible' : 'hidden'; });
  };
  const toMap = (clientX, clientY) => { const r = svg.getBoundingClientRect(); return { x: vb.x + (clientX - r.left) / r.width * vb.w, y: vb.y + (clientY - r.top) / r.height * vb.h }; };
  function zoomAt(factor, clientX, clientY) {
    const r = svg.getBoundingClientRect(), p = toMap(clientX ?? r.left + r.width / 2, clientY ?? r.top + r.height / 2);
    const nextW = vb.w / factor, k = nextW / vb.w;
    vb.x = p.x - (p.x - vb.x) * k; vb.y = p.y - (p.y - vb.y) * k; vb.w = nextW; apply();
  }
  function focusRegion(cx, cy, widthUnits) { vb.w = widthUnits; vb.h = vb.w * aspect(); vb.x = cx - vb.w / 2; vb.y = cy - vb.h / 2; apply(); }

  /* Nearest seat to a point in map units: rows are CELL.rowGap apart, the target is the whole cell pitch×gap, not just the painted rectangle. */
  function cellAt(p) {
    if (!rowsByY.length) return null;
    const row = rowsByY.reduce((best, list) => (Math.abs(list[0].y - p.y) < Math.abs(best[0].y - p.y) ? list : best), rowsByY[0]);
    if (Math.abs(row[0].y - p.y) > CELL.rowGap * 0.62) return null;
    let lo = 0, hi = row.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (row[mid].x < p.x) lo = mid + 1; else hi = mid; }
    const best = [row[lo - 1], row[lo]].filter(Boolean).reduce((a, b) => (Math.abs(a.x - p.x) < Math.abs(b.x - p.x) ? a : b));
    return Math.abs(best.x - p.x) <= CELL.pitch * 0.62 ? best : null;
  }
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let tween = 0;
  function tweenTo(next, ms = 180) {
    cancelAnimationFrame(tween);
    if (reducedMotion.matches) { vb = { ...vb, ...next }; apply(); return; }
    const from = { ...vb }, start = performance.now();
    const tick = now => {
      const t = Math.min(1, (now - start) / ms), k = 1 - Math.pow(1 - t, 3);
      vb.x = from.x + (next.x - from.x) * k; vb.y = from.y + (next.y - from.y) * k; vb.w = from.w + (next.w - from.w) * k; apply();
      if (t < 1) tween = requestAnimationFrame(tick);
    };
    tween = requestAnimationFrame(tick);
  }
  function zoomAssist(cell) {
    const w = widthForPitch(COMFORT_PITCH), h = w * aspect();
    tweenTo({ x: cell.x - w / 2, y: cell.y - h / 2, w, h });
    onZoomAssist?.(cell.seat);
  }

  function labelFor(seat) {
    const status = provider.statusOf(seat.id);
    return `${seatLabel(seat)}, ${STATUS_LABEL[status].toLowerCase()}${selection.has(seat.id) ? ', selezionato' : ''}`;
  }
  function paintOne(rect, seat) {
    const status = provider.statusOf(seat.id), selected = selection.has(seat.id);
    rect.setAttribute('class', `c ${CLASS[status]}${selected ? ' sel' : ''}${onlyAvailable && status !== SeatStatus.AVAILABLE ? ' dim' : ''}`);
    rect.setAttribute('aria-label', labelFor(seat));
    if (status === SeatStatus.AVAILABLE || selected) { rect.setAttribute('role', 'checkbox'); rect.setAttribute('aria-checked', String(selected)); rect.removeAttribute('aria-disabled'); }
    else { rect.setAttribute('role', 'img'); rect.removeAttribute('aria-checked'); rect.setAttribute('aria-disabled', 'true'); }
  }
  function paint() { if (map) for (const cell of map.cells) paintOne(rects.get(cell.id), cell.seat); }

  /** `only`: Set of seat ids (one area); without it the whole tier is drawn. `label` names the map for assistive technology. */
  function show(sector, tier, { only = null, label = null } = {}) {
    map = buildSectorMap(index.seats, sector, tier, only);
    svg.setAttribute('aria-label', label ?? 'Mappa dei posti del settore');
    bounds = map.bounds; rects = new Map(); rowsByY = [];
    cellLayer.replaceChildren(); rowLayer.replaceChildren();
    const frag = document.createDocumentFragment();
    for (const cell of map.cells) {
      const rect = el('rect', { x: (cell.x - CELL.w / 2).toFixed(1), y: (cell.y - CELL.h / 2).toFixed(1), width: CELL.w, height: CELL.h, rx: 1.8, 'data-id': cell.id, tabindex: -1 });
      rects.set(cell.id, rect); frag.append(rect);
    }
    cellLayer.append(frag);
    rail.replaceChildren(); railEls = map.rows.map(row => { const node = document.createElement('span'); node.textContent = row.label; rail.append(node); return { node, y: row.y }; });
    rowLayer.append(el('rect', { x: bounds.x, y: -CELL.rowGap, width: bounds.w, height: 3, rx: 1.5, class: 'pitch-edge' }));
    const byRow = new Map();
    for (const cell of map.cells) { if (!byRow.has(cell.seat.row)) byRow.set(cell.seat.row, []); byRow.get(cell.seat.row).push(cell); }
    for (const list of byRow.values()) list.sort((a, b) => a.x - b.x);
    rowsByY = [...byRow].sort((a, b) => a[0] - b[0]).map(([, list]) => list);
    paint();
    vb = { x: bounds.x, y: bounds.y, w: bounds.w, h: bounds.h }; apply();
    const first = rects.values().next().value; activeId = first?.dataset.id ?? null;
    if (first) first.tabIndex = 0;
  }
  function setRoving(id) {
    if (activeId && rects.get(activeId)) rects.get(activeId).tabIndex = -1;
    activeId = id; const rect = rects.get(id); if (rect) rect.tabIndex = 0;
  }
  function revealCell(cell) {
    const margin = 24;
    if (cell.x < vb.x + margin) vb.x = cell.x - margin; else if (cell.x > vb.x + vb.w - margin) vb.x = cell.x - vb.w + margin;
    if (cell.y < vb.y + margin) vb.y = cell.y - margin; else if (cell.y > vb.y + vb.h - margin) vb.y = cell.y - vb.h + margin;
    apply();
  }
  const cellById = id => map?.cells.find(cell => cell.id === id);

  function toggleId(id) {
    const result = selection.toggle(id);
    if (!result.ok) onReject?.(id, result.reason);
    return result;
  }

  /* pointer handling: tap toggles, drag pans, two fingers pinch, wheel zooms */
  svg.addEventListener('pointerdown', event => {
    svg.setPointerCapture?.(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), w: vb.w }; drag = null; }
    else drag = { id: event.pointerId, x: event.clientX, y: event.clientY, vx: vb.x, vy: vb.y, moved: false, target: event.target };
  });
  svg.addEventListener('pointermove', event => {
    if (pointers.has(event.pointerId)) pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      const r = svg.getBoundingClientRect(), p = toMap((a.x + b.x) / 2, (a.y + b.y) / 2);
      const nextW = pinch.w * pinch.d / Math.max(10, d), k = nextW / vb.w;
      vb.x = p.x - (p.x - vb.x) * k; vb.y = p.y - (p.y - vb.y) * k; vb.w = nextW; apply(); void r; return;
    }
    if (drag && drag.id === event.pointerId) {
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 5) drag.moved = true;
      if (drag.moved) { const r = svg.getBoundingClientRect(); vb.x = drag.vx - dx / r.width * vb.w; vb.y = drag.vy - dy / r.height * vb.h; apply(); host.classList.add('panning'); }
    }
    if (event.pointerType === 'mouse' && !drag?.moved) { const cell = cellAt(toMap(event.clientX, event.clientY)); if (cell && pitchPx() >= DIRECT_PITCH) onFocusSeat?.(cell.seat); }
  });
  const end = event => {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinch = null;
    if (drag && drag.id === event.pointerId) {
      if (!drag.moved && event.type === 'pointerup') {
        const cell = cellAt(toMap(event.clientX, event.clientY));
        if (cell) {
          onFocusSeat?.(cell.seat);
          if (pitchPx() < (event.pointerType === 'mouse' ? MOUSE_PITCH : DIRECT_PITCH)) zoomAssist(cell);   // too small to hit reliably: zoom first, then select
          else { toggleId(cell.id); setRoving(cell.id); }
        }
      }
      drag = null; host.classList.remove('panning');
    }
  };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  svg.addEventListener('wheel', event => { event.preventDefault(); zoomAt(Math.exp(-event.deltaY * 0.0016), event.clientX, event.clientY); }, { passive: false });
  host.querySelector('.map-zoom').addEventListener('click', event => {
    const kind = event.target.closest('[data-zoom]')?.dataset.zoom;
    if (kind === 'in') zoomAt(1.6); else if (kind === 'out') zoomAt(1 / 1.6); else if (kind === 'fit') { vb = { x: bounds.x, y: bounds.y, w: bounds.w, h: bounds.h }; apply(); }
  });

  /* keyboard */
  svg.addEventListener('keydown', event => {
    const rect = event.target.closest?.('rect.c');
    if (event.key === '+' || event.key === '=') { zoomAt(1.4); return; }
    if (event.key === '-') { zoomAt(1 / 1.4); return; }
    if (!rect) return;
    const cell = cellById(rect.dataset.id), row = rowsByY.findIndex(list => list.includes(cell)), list = rowsByY[row], at = list.indexOf(cell);
    let target = null;
    if (event.key === 'ArrowRight') target = list[at + 1]; else if (event.key === 'ArrowLeft') target = list[at - 1];
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const other = rowsByY[row + (event.key === 'ArrowDown' ? 1 : -1)];
      if (other) target = other.reduce((best, c) => (Math.abs(c.x - cell.x) < Math.abs(best.x - cell.x) ? c : best), other[0]);
    } else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggleId(cell.id); return; }
    else if (event.key === 'Home') target = list[0]; else if (event.key === 'End') target = list[list.length - 1];
    if (target) { event.preventDefault(); setRoving(target.id); revealCell(target); rects.get(target.id).focus({ preventScroll: true }); onFocusSeat?.(target.seat); }
  });
  svg.addEventListener('focusin', event => { const rect = event.target.closest?.('rect.c'); if (rect) { setRoving(rect.dataset.id); onFocusSeat?.(index.byId.get(rect.dataset.id)); } });

  selection.subscribe(() => paint());
  new ResizeObserver(() => { if (bounds) apply(); }).observe(svg);

  return {
    show, paint,
    setOnlyAvailable(value) { onlyAvailable = value; paint(); },
    zoomToSeats(ids, minWidth = null) {
      const cells = ids.map(cellById).filter(Boolean); if (!cells.length) return;
      const xs = cells.map(c => c.x), ys = cells.map(c => c.y);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      focusRegion(cx, cy, Math.max(minWidth ?? widthForPitch(COMFORT_PITCH), Math.max(...xs) - Math.min(...xs) + 90));
    },
    zoomAround(seat, width) { const cell = cellById(seat.id); if (cell) focusRegion(cell.x, cell.y, width); },
    fit() { vb = { x: bounds.x, y: bounds.y, w: bounds.w, h: bounds.h }; apply(); },
    focusSeat(id) { setRoving(id); },
    get tier() { return map?.tier; },
    pitchPx, comfortWidth: () => widthForPitch(COMFORT_PITCH),
    clearFocus() { /* seat focus lives in the booking UI */ },
  };
}
