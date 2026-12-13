import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeatLayout } from '../../src/seat-layout.js';
import { createSeatStore, Status } from '../../src/next/core/seat-store.js';
import { createSelectionStore } from '../../src/next/core/selection-store.js';
import { IACOVONE, applyInventory } from '../../src/next/core/stadium-config.js';
import * as M from '../../src/next/ui/fallback-2d-model.js';

const seats = createSeatLayout(); const store = createSeatStore(seats, { sectors: IACOVONE.sectors, tiers: IACOVONE.tiers });
applyInventory(store, IACOVONE, IACOVONE.statusProvider(seats));
const size = { w: 414, h: 380 }, index = M.buildIndex(store, IACOVONE);
const firstWith = (st, pred = () => true) => { for (let i = 0; i < store.count; i++) if (store.status[i] === st && pred(i)) return i; return -1; };

test('projection: north (+x) is up, east (+z) is right, not mirrored; project/unproject round-trip', () => {
  const view = M.fitView(store.bounds, size), o = [0, 0];
  const n = M.project(view, size, 50, 0), s = M.project(view, size, -50, 0), e = M.project(view, size, 0, 40), w = M.project(view, size, 0, -40);
  assert.ok(n[1] < s[1], 'north above south'); assert.ok(e[0] > w[0], 'east right of west'); assert.ok(Math.abs(n[0] - s[0]) < 1e-9 && Math.abs(e[1] - w[1]) < 1e-9);
  const c = M.project(view, size, view.cx, view.cz, o); assert.ok(Math.abs(c[0] - size.w / 2) < 1e-9 && Math.abs(c[1] - size.h / 2) < 1e-9);
  const p = M.unproject(view, size, 123, 77), back = M.project(view, size, p.x, p.z); assert.ok(Math.abs(back[0] - 123) < 1e-6 && Math.abs(back[1] - 77) < 1e-6);
  // real sectors land where their names say
  const anchors = Object.fromEntries(M.sectorAnchors(store, IACOVONE).map(a => [a.key, M.project(view, size, a.x, a.z)]));
  assert.ok(anchors.north[1] < anchors.south[1] && anchors.east[0] > anchors.west[0]);
});
test('fitView puts every seat inside the canvas; zoomAt keeps the point under the finger fixed and respects the limits', () => {
  const view = M.fitView(store.bounds, size), pr = [0, 0];
  for (const i of [0, 4000, 9000, 15511, store.indexOf('L-16-0089')]) { M.project(view, size, store.x[i], store.z[i], pr); assert.ok(pr[0] >= 0 && pr[0] <= size.w && pr[1] >= 0 && pr[1] <= size.h); }
  const lim = M.zoomLimits(store, view.scale), px = 300, py = 90, before = M.unproject(view, size, px, py);
  const z = M.zoomAt(view, size, px, py, 3, lim), after = M.unproject(z, size, px, py);
  assert.ok(Math.abs(before.x - after.x) < 1e-6 && Math.abs(before.z - after.z) < 1e-6); assert.ok(z.scale > view.scale);
  assert.equal(M.zoomAt(view, size, px, py, 1e6, lim).scale, lim.max); assert.equal(M.zoomAt(view, size, px, py, 1e-6, lim).scale, lim.min);
  assert.ok(Math.abs(lim.pitch - 0.9) < 0.1, `pitch ${lim.pitch}`);
  const pan = M.panBy(view, 40, -25), moved = M.project(pan, size, 10, 10), orig = M.project(view, size, 10, 10); assert.ok(Math.abs(moved[0] - orig[0] - 40) < 1e-6 && Math.abs(moved[1] - orig[1] + 25) < 1e-6, 'content follows the finger');
  const far = M.clampView({ cx: 9999, cz: -9999, scale: 3 }, store.bounds); assert.equal(far.cx, store.bounds.maxX); assert.equal(far.cz, store.bounds.minZ);
});
test('hit-test: the seat under the pointer is found; the nearest wins; 22 px tolerance; nothing far away', () => {
  const ht = M.createHitTester(store), view = { cx: store.x[0], cz: store.z[0], scale: 40 };
  const target = store.indexOf('L-10-0030'), v = { cx: store.x[target], cz: store.z[target], scale: 40 }, c = M.project(v, size, store.x[target], store.z[target]);
  assert.equal(ht.hit(v, size, c[0], c[1]).index, target);
  assert.equal(ht.hit(v, size, c[0] + 4, c[1] - 3).index, target, 'within a few px still the same seat at 40 px/m');
  assert.equal(ht.hit(view, size, 0, 0, 22).index >= -1, true);
  // brute-force parity on 300 pixels at two zooms
  for (const scale of [6, 40]) for (let k = 0; k < 300; k++) {
    const vv = { cx: -20 + (k % 7) * 9, cz: 25 + (k % 5) * 7, scale }, px = (k * 61) % size.w, py = (k * 37) % size.h, r = ht.hit(vv, size, px, py);
    let best = -1, bd = Infinity; const pr = [0, 0]; for (let i = 0; i < store.count; i++) { M.project(vv, size, store.x[i], store.z[i], pr); const d = Math.hypot(pr[0] - px, pr[1] - py); if (d < bd) { bd = d; best = i; } }
    if (bd <= 22) assert.equal(r.index, best, `scale ${scale} px ${px},${py}`); else assert.equal(r.index, -1);
  }
  const outside = M.createHitTester(store).hit({ cx: 400, cz: 0, scale: 5 }, size, 5, 5); assert.equal(outside.index, -1, 'canvas looking at empty space');
  const near = ht.hit(v, size, c[0] + 15, c[1]); assert.ok(near.index >= 0 && near.distPx <= 22);
});
test('hierarchy: 4 sectors, 2 rings, 17 lower + 12 upper rows; counts add up and match the store; rows/seats are ordered', () => {
  assert.equal(index.sectors.length, 4); let total = 0, free = 0;
  for (const s of index.sectors) {
    assert.deepEqual(s.tiers.map(t => t.key), ['L', 'U']); assert.equal(s.tiers[0].rows.length, 17); assert.equal(s.tiers[1].rows.length, 12);
    let f = 0; for (const t of s.tiers) for (const r of t.rows) { f += r.free; assert.ok(r.free <= r.total); assert.equal(r.minPrice === null, r.free === 0); }
    assert.equal(f, s.free); total += s.total; free += s.free;
  }
  assert.equal(total, 15512); assert.equal(free, store.status.filter(v => v === Status.AVAILABLE).length);
  const rows = M.rowsOf(index, 'west', 'L'); assert.deepEqual(rows.map(r => r.row), [...Array(17).keys()]); assert.equal(rows[9].rowNo, 10);
  const items = M.seatsOfRow(index, rows[9].lane); assert.ok(items.length > 20); assert.ok(items.every((k, p) => p === 0 || store.seatNo[items[p - 1]] < store.seatNo[k]));
  assert.ok(items.every(k => store.sectorName(k) === 'west' && store.tierName(k) === 'L' && store.row[k] === 9));
  // minPrice = cheapest AVAILABLE seat of that ring
  const t = index.sectors[0].tiers[0]; let mp = Infinity; for (const k of t.items) if (store.status[k] === Status.AVAILABLE) mp = Math.min(mp, store.price[k]); assert.equal(t.minPrice, mp);
  // every seat belongs to exactly one row list
  const seen = new Set(); for (const s of index.sectors) for (const t2 of s.tiers) for (const r of t2.rows) for (const k of r.items) { assert.ok(!seen.has(k)); seen.add(k); } assert.equal(seen.size, store.count);
  const loc = M.locate(index, store, store.indexOf('L-10-0030')); assert.equal(index.laneInfo[loc.lane].row, 10); assert.equal(loc.tier, 'L');
});
test('refreshIndex follows inventory changes without touching ids', () => {
  const copy = createSeatStore(seats, { sectors: IACOVONE.sectors, tiers: IACOVONE.tiers }); applyInventory(copy, IACOVONE, IACOVONE.statusProvider(seats));
  const idx = M.buildIndex(copy, IACOVONE), s0 = idx.sectors[0].free, a = copy.status.indexOf(Status.AVAILABLE), sec = copy.sectorName(a);
  const before = idx.sectorBy.get(sec).free; copy.status[a] = Status.SOLD; M.refreshIndex(idx, copy); assert.equal(idx.sectorBy.get(sec).free, before - 1); assert.ok(s0 >= 0);
  const b = M.bucketByStatus(copy); assert.equal(b.reduce((t, x) => t + x.length, 0), copy.count); assert.ok(b[Status.SOLD].includes(a));
});
test('spoken label: sector, ring, row, seat, state, price; status words never rely on colour', () => {
  const i = firstWith(Status.AVAILABLE, k => store.sectorName(k) === 'west' && store.tierName(k) === 'L' && store.row[k] === 9);
  const txt = M.seatSpeech(store, IACOVONE, i); assert.equal(txt, `Tribuna Ovest, anello inferiore, fila 10, posto ${store.seatNo[i]}, libero, ${store.price[i]} euro`);
  assert.equal(M.seatSpeech(store, IACOVONE, i, { selected: true }), `Tribuna Ovest, anello inferiore, fila 10, posto ${store.seatNo[i]}, selezionato, ${store.price[i]} euro`);
  assert.equal(M.seatShortSpeech(store, IACOVONE, i), `posto ${store.seatNo[i]}, libero, ${store.price[i]} euro`);
  const sold = firstWith(Status.SOLD); assert.match(M.seatSpeech(store, IACOVONE, sold), /, venduto$/);
  assert.match(M.seatSpeech(store, IACOVONE, firstWith(Status.RESERVED)), /riservato agli abbonati$/); assert.match(M.seatSpeech(store, IACOVONE, firstWith(Status.BLOCKED)), /non vendibile$/); assert.match(M.seatSpeech(store, IACOVONE, firstWith(Status.HELD)), /trattenuto temporaneamente$/);
  assert.equal(new Set(Object.values(M.STATUS_GLYPH)).size, 6, 'one distinct glyph per state + selected'); assert.equal(new Set(Object.values(M.STATUS_WORD)).size, 5);
  assert.equal(M.unavailableReason(store, sold), 'venduto'); assert.equal(M.unavailableReason(store, i), null); assert.equal(M.unavailableReason(store, i, { limitReached: true }), 'limite di posti raggiunto'); assert.equal(M.unavailableReason(store, i, { limitReached: true, selected: true }), null);
  assert.equal(M.priceShort(52, IACOVONE), '52 €'); assert.equal(M.totalSpeech(1, 52, IACOVONE), 'totale 1 posto, 52 euro'); assert.equal(M.totalSpeech(0, 0, IACOVONE), 'nessun posto selezionato');
});
test('announcements follow the selection store events', () => {
  const sel = createSelectionStore(store, { max: 2 }), log = []; sel.subscribe((list, change) => log.push(M.changeAnnouncement(store, IACOVONE, change, list, sel.total())));
  const a = firstWith(Status.AVAILABLE), b = firstWith(Status.AVAILABLE, k => k > a + 500), c = firstWith(Status.AVAILABLE, k => k > b + 500);
  sel.toggle(a); sel.toggle(b); const refused = sel.toggle(c); sel.toggle(a); sel.clear();
  assert.match(log[0], /^Posto aggiunto: Tribuna|^Posto aggiunto: Curva/); assert.match(log[0], new RegExp(`totale 1 posto, ${store.price[a]} euro$`));
  assert.match(log[1], new RegExp(`totale 2 posti, ${store.price[a] + store.price[b]} euro$`));
  assert.equal(refused.reason, 'limit'); assert.match(M.refusalAnnouncement(store, IACOVONE, c, refused, 2), /al massimo 2 posti/);
  assert.match(log[2], /^Posto rimosso/); assert.match(log[3], /^Selezione svuotata, nessun posto selezionato$/);
  assert.match(M.refusalAnnouncement(store, IACOVONE, firstWith(Status.SOLD), { ok: false, reason: 'unavailable' }, 2), /non selezionabile.*venduto/);
});
test('pitch rectangle (estimate) lies inside the stands', () => {
  const r = M.pitchRect(store); assert.ok(r && r.x0 < 0 && r.x1 > 0 && r.z0 < 0 && r.z1 > 0); assert.ok(r.x1 < store.bounds.maxX && r.z1 < store.bounds.maxZ);
});
