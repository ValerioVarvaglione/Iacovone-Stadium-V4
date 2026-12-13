// NX · Fallback 2D — pure model (no DOM, no THREE): plan projection, hit-testing, seat hierarchy, spoken labels.
//
// ORIENTATION (documented, never inverted): the venue uses north = +x, east = +z (y up). Seen from above this is a normal map:
//   NORTH IS UP on screen (screen y decreases when x grows) and EAST IS TO THE RIGHT (screen x grows with z).
//   A top-down view with north up has east on the right only when east = +z follows north = +x in this handedness (E × N = up): it does, so the plan is NOT mirrored.
//   Consequence: Curva Nord at the top, Curva Sud at the bottom, Tribuna Ovest on the left, Tribuna Est on the right.
//
// A "view" is { cx: world x of the screen centre, cz: world z of the screen centre, scale: pixels per metre }; the canvas size is passed separately as { w, h }.
import { Status } from '../core/seat-store.js';
import { createGrid } from '../core/spatial-grid.js';

export const ORIENTATION = Object.freeze({ up: 'north (+x)', right: 'east (+z)', note: 'north up, east right, not mirrored' });
export const FINGER_TOLERANCE_PX = 22;      // radius of the touch target for picking a seat on the plan
export const MIN_SELECT_PITCH_PX = 14;      // below this on-screen seat spacing a tap zooms instead of selecting (seats would be indistinguishable)
export const MAX_PITCH_PX = 46;             // maximum zoom: seat spacing on screen

// ───────────────────────── projection ─────────────────────────
/** pixel position of a world point. Writes into `out` (length 2) when given, to stay allocation-free in the draw loop. */
export function project(view, size, x, z, out = [0, 0]) { out[0] = size.w / 2 + (z - view.cz) * view.scale; out[1] = size.h / 2 - (x - view.cx) * view.scale; return out; }
/** world point under a pixel */
export function unproject(view, size, px, py) { return { x: view.cx - (py - size.h / 2) / view.scale, z: view.cz + (px - size.w / 2) / view.scale }; }
/** view that fits the seat bounds in the canvas with `padding` px around */
export function fitView(bounds, size, padding = 28) {
  const spanX = Math.max(1, bounds.maxX - bounds.minX), spanZ = Math.max(1, bounds.maxZ - bounds.minZ);
  const scale = Math.max(0.2, Math.min((size.w - 2 * padding) / spanZ, (size.h - 2 * padding) / spanX));
  return { cx: (bounds.minX + bounds.maxX) / 2, cz: (bounds.minZ + bounds.maxZ) / 2, scale };
}
/** median distance between neighbouring seats of the same row (metres), measured once on a sample */
export function seatPitch(store) {
  const d = []; const step = Math.max(1, Math.floor(store.lanes.length / 24));
  for (let li = 0; li < store.lanes.length; li += step) { const it = store.lanes[li].items; for (let k = 1; k < it.length && k < 40; k++) { const a = it[k - 1], b = it[k]; d.push(Math.hypot(store.x[a] - store.x[b], store.z[a] - store.z[b])); } }
  if (!d.length) return 0.9; d.sort((a, b) => a - b); return d[d.length >> 1];
}
/** zoom limits (px per metre): min = a bit under "fit", max = seat pitch of MAX_PITCH_PX */
export function zoomLimits(store, fitScale) { const pitch = seatPitch(store); return { min: fitScale * 0.85, max: Math.max(fitScale * 4, MAX_PITCH_PX / pitch), pitch, selectScale: MIN_SELECT_PITCH_PX / pitch }; }
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** zoom by `factor` keeping the world point under (px,py) fixed */
export function zoomAt(view, size, px, py, factor, limits) {
  const scale = clamp(view.scale * factor, limits.min, limits.max), p = unproject(view, size, px, py);
  return { scale, cx: p.x + (py - size.h / 2) / scale, cz: p.z - (px - size.w / 2) / scale };
}
/** drag: the content follows the finger */
export const panBy = (view, dxPx, dyPx) => ({ scale: view.scale, cx: view.cx + dyPx / view.scale, cz: view.cz - dxPx / view.scale });
/** keep the centre inside the stadium bounds (so the user can never lose the plan) */
export function clampView(view, bounds) { return { scale: view.scale, cx: clamp(view.cx, bounds.minX, bounds.maxX), cz: clamp(view.cz, bounds.minZ, bounds.maxZ) }; }
/** centre the view on a seat, zoomed enough for it to be selectable */
export const viewOnSeat = (view, store, i, minScale = 0) => ({ cx: store.x[i], cz: store.z[i], scale: Math.max(view.scale, minScale) });
/** world rectangle covered by the canvas (for culling) */
export function worldBox(view, size) { const a = unproject(view, size, 0, 0), b = unproject(view, size, size.w, size.h); return { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z) }; }

// ───────────────────────── hit-testing ─────────────────────────
/** nearest seat to a pixel within the finger tolerance. Grid built once; the query is O(cells + candidates), no per-call allocation except the result. */
export function createHitTester(store, { tolerancePx = FINGER_TOLERANCE_PX, cell = 4 } = {}) {
  const grid = createGrid(store.x, store.z, store.count, cell), out = [];
  /** returns { index, distPx } (index -1 when nothing is within tolerance). `distPx` is the on-screen distance to the seat centre. */
  function hit(view, size, px, py, tol = tolerancePx) {
    const p = unproject(view, size, px, py), rWorld = tol / view.scale; grid.queryRadius(p.x, p.z, rWorld, out);
    let best = -1, bestD = Infinity;
    for (let k = 0; k < out.length; k++) { const i = out[k], dx = (store.z[i] - p.z) * view.scale, dy = (store.x[i] - p.x) * view.scale, d = Math.hypot(dx, dy); if (d < bestD) { bestD = d; best = i; } }
    return bestD <= tol ? { index: best, distPx: bestD } : { index: -1, distPx: Infinity };
  }
  return { hit, grid, tolerancePx };
}

// ───────────────────────── hierarchy: sector → tier → row → seats ─────────────────────────
const MAXP = Infinity;
function summarise(items, store) { let free = 0, minPrice = MAXP; for (const i of items) if (store.status[i] === Status.AVAILABLE) { free++; if (store.price[i] < minPrice) minPrice = store.price[i]; } return { free, total: items.length, minPrice: free ? minPrice : null }; }
/** Builds the hierarchy once (row order = row number, seat order = seat number). Counts are refreshed with refreshIndex() after an inventory change. */
export function buildIndex(store, config) {
  const sectorOrder = config?.sectors ?? store.sectors, tierOrder = config?.tiers ?? store.tiers;
  const sectors = sectorOrder.filter(s => store.sectors.includes(s)).map(key => ({ key, label: config?.sectorLabel?.[key] ?? key, tiers: [], rows: [], items: [] }));
  const sBy = new Map(sectors.map(s => [s.key, s])), laneInfo = new Array(store.lanes.length);
  store.lanes.forEach((lane, li) => {
    const first = lane.items[0]; const sKey = store.sectorName(first), tKey = store.tierName(first), sec = sBy.get(sKey); if (!sec) return;
    let tier = sec.tiers.find(t => t.key === tKey); if (!tier) { tier = { key: tKey, label: config?.tierLabel?.[tKey] ?? tKey, rows: [], items: [], sector: sKey }; sec.tiers.push(tier); }
    const row = { lane: li, key: lane.key, sector: sKey, tier: tKey, row: store.row[first], rowNo: store.row[first] + 1, items: lane.items, free: 0, total: lane.items.length, minPrice: null };
    tier.rows.push(row); laneInfo[li] = row; for (const i of lane.items) { tier.items.push(i); sec.items.push(i); }
  });
  for (const s of sectors) { s.tiers.sort((a, b) => tierOrder.indexOf(a.key) - tierOrder.indexOf(b.key)); for (const t of s.tiers) t.rows.sort((a, b) => a.row - b.row); }
  const index = { sectors, laneInfo, sectorBy: sBy };
  refreshIndex(index, store); return index;
}
/** recompute free counts and minimum price for every sector/tier/row (call after inventory or status changes) */
export function refreshIndex(index, store) {
  for (const s of index.sectors) {
    for (const t of s.tiers) { for (const r of t.rows) Object.assign(r, summarise(r.items, store)); Object.assign(t, summarise(t.items, store)); }
    Object.assign(s, summarise(s.items, store));
  }
  return index;
}
export const sectorList = index => index.sectors;
export const tiersOf = (index, sectorKey) => index.sectorBy.get(sectorKey)?.tiers ?? [];
/** file (rows) of a sector/tier ring, ordered by row number */
export const rowsOf = (index, sectorKey, tierKey) => tiersOf(index, sectorKey).find(t => t.key === tierKey)?.rows ?? [];
/** seats of a row as an array of store indexes, ordered by seat number */
export const seatsOfRow = (index, lane) => index.laneInfo[lane]?.items ?? [];
/** where a seat lives in the hierarchy */
export function locate(index, store, i) { const lane = store.laneOf[i]; const r = index.laneInfo[lane]; return r ? { sector: r.sector, tier: r.tier, lane } : null; }

// ───────────────────────── spoken labels ─────────────────────────
export const STATUS_WORD = Object.freeze({ [Status.AVAILABLE]: 'libero', [Status.SOLD]: 'venduto', [Status.RESERVED]: 'riservato agli abbonati', [Status.BLOCKED]: 'non vendibile', [Status.HELD]: 'trattenuto temporaneamente' });
/** one glyph per state, so state never relies on colour alone ("selected" has its own) */
export const STATUS_GLYPH = Object.freeze({ [Status.AVAILABLE]: '●', [Status.SOLD]: '■', [Status.RESERVED]: '◆', [Status.BLOCKED]: '✕', [Status.HELD]: '▲', selected: '✓' });   // same shapes the canvas draws
export const lowerFirst = s => s ? s[0].toLowerCase() + s.slice(1) : s;
const CURRENCY_WORD = { EUR: 'euro' };
export const currencyWord = config => CURRENCY_WORD[config?.currency ?? 'EUR'] ?? config?.currency ?? 'euro';
/** "52 euro" for speech / "52 €" for display */
export const priceSpoken = (n, config) => `${n} ${currencyWord(config)}`;
export const priceShort = (n, config) => `${n} ${(config?.currency ?? 'EUR') === 'EUR' ? '€' : config.currency}`;
export const plural = (n, one, many) => n === 1 ? one : many;
/** reason an unavailable seat cannot be chosen, or null. `limit` = max seats reached. */
export function unavailableReason(store, i, { limitReached = false, selected = false } = {}) {
  if (selected) return null;
  const st = store.status[i]; if (st !== Status.AVAILABLE) return STATUS_WORD[st] ?? 'non disponibile';
  return limitReached ? 'limite di posti raggiunto' : null;
}
/** «Tribuna Ovest, anello inferiore, fila 10, posto 24, libero, 52 euro» (price only when the seat is on sale; "selezionato" replaces "libero" for chosen seats) */
export function seatSpeech(store, config, i, { selected = false, withPrice = true } = {}) {
  const sector = config?.sectorLabel?.[store.sectorName(i)] ?? store.sectorName(i), tier = lowerFirst(config?.tierLabel?.[store.tierName(i)] ?? store.tierName(i));
  const st = store.status[i], word = selected ? 'selezionato' : STATUS_WORD[st] ?? 'non disponibile';
  const parts = [sector, tier, `fila ${store.row[i] + 1}`, `posto ${store.seatNo[i]}`, word];
  if (withPrice && (selected || st === Status.AVAILABLE)) parts.push(priceSpoken(store.price[i], config));
  return parts.join(', ');
}
/** shorter label for a seat inside an already-announced row: «posto 24, libero, 52 euro» */
export function seatShortSpeech(store, config, i, opts = {}) { const full = seatSpeech(store, config, i, opts); return full.split(', ').slice(3).join(', '); }
/** «totale 2 posti, 104 euro» · «nessun posto selezionato» */
export function totalSpeech(count, total, config) { return count ? `totale ${count} ${plural(count, 'posto', 'posti')}, ${priceSpoken(total, config)}` : 'nessun posto selezionato'; }
/** announcement for a selection change (Italian). `change` is the object emitted by the selection store. */
export function changeAnnouncement(store, config, change, list, total) {
  const tot = totalSpeech(list.length, total, config);
  switch (change?.type) {
    case 'add': return `Posto aggiunto: ${seatSpeech(store, config, change.index, { selected: false })}, ${tot}`;
    case 'remove': return `Posto rimosso: ${seatSpeech(store, config, change.index, { withPrice: false })}, ${tot}`;
    case 'addMany': return `${change.indexes.length} ${plural(change.indexes.length, 'posto aggiunto', 'posti aggiunti')}, ${tot}`;
    case 'clear': return `Selezione svuotata, ${tot}`;
    case 'prune': return `${change.indexes.length} ${plural(change.indexes.length, 'posto non più disponibile è stato rimosso', 'posti non più disponibili sono stati rimossi')}, ${tot}`;
    case 'restore': return `Selezione ripristinata, ${tot}`;
    default: return tot;
  }
}
/** announcement when toggle() is refused */
export function refusalAnnouncement(store, config, i, result, max) {
  if (result?.reason === 'limit') return `Limite raggiunto: puoi scegliere al massimo ${max} posti. Rimuovine uno per sceglierne un altro.`;
  return `Posto non selezionabile: ${seatSpeech(store, config, i, { withPrice: false })}`;
}

// ───────────────────────── map furniture (estimates drawn from the seat data only) ─────────────────────────
/** label anchors: centroid of each sector's seats (world metres) */
export function sectorAnchors(store, config) {
  const acc = store.sectors.map(() => ({ x: 0, z: 0, n: 0 }));
  for (let i = 0; i < store.count; i++) { const a = acc[store.sector[i]]; a.x += store.x[i]; a.z += store.z[i]; a.n++; }
  return store.sectors.map((key, k) => ({ key, label: config?.sectorLabel?.[key] ?? key, x: acc[k].n ? acc[k].x / acc[k].n : 0, z: acc[k].n ? acc[k].z / acc[k].n : 0 }));
}
/** ESTIMATED pitch rectangle: the area inside the innermost row of each side (lower ring, row 0). Not a surveyed measurement: it is only a drawing aid. */
export function pitchRect(store) {
  let south = -Infinity, north = Infinity, west = -Infinity, east = Infinity;
  for (let i = 0; i < store.count; i++) {
    if (store.row[i] !== 0 || store.tier[i] !== 0) continue; const s = store.sectorName(i);
    if (s === 'south') south = Math.max(south, store.x[i]); else if (s === 'north') north = Math.min(north, store.x[i]); else if (s === 'west') west = Math.max(west, store.z[i]); else if (s === 'east') east = Math.min(east, store.z[i]);
  }
  return Number.isFinite(south + north + west + east) ? { x0: south, x1: north, z0: west, z1: east } : null;
}
/** seat indexes grouped by status (draw loop batches by colour) */
export function bucketByStatus(store) {
  const counts = [0, 0, 0, 0, 0]; for (let i = 0; i < store.count; i++) counts[store.status[i]]++;
  const out = counts.map(c => new Uint32Array(c)), fill = [0, 0, 0, 0, 0]; for (let i = 0; i < store.count; i++) { const s = store.status[i]; out[s][fill[s]++] = i; }
  return out;
}
