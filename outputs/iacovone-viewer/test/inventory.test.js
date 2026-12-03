import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeatLayout } from '../src/seat-layout.js';
import { createSeatIndex, buildSectorMap, SECTOR_IDS } from '../src/seat-map-model.js';
import { createDemoInventoryProvider, SeatStatus, isPubliclyAvailable } from '../src/inventory.js';
import { createSelection, suggestSeats } from '../src/selection.js';

const seats = createSeatLayout();
const index = createSeatIndex(seats);

test('il provider dimostrativo è deterministico e copre tutti i posti e tutti gli stati', () => {
  const a = createDemoInventoryProvider({ seats }), b = createDemoInventoryProvider({ seats });
  assert.ok(a.isDemo && /dimostrativo/i.test(a.label));
  for (const seat of seats.slice(0, 500)) assert.equal(a.statusOf(seat.id), b.statusOf(seat.id));
  const summary = a.summary();
  for (const key of Object.values(SeatStatus)) assert.ok(summary[key] > 0, key);
  assert.equal(Object.values(summary).reduce((s, v) => s + v, 0), seats.length);
});

test('i posti abbonati restano nella geometria ma non sono disponibili al pubblico', () => {
  const provider = createDemoInventoryProvider({ seats });
  const sub = seats.find(seat => provider.statusOf(seat.id) === SeatStatus.SUBSCRIBER_RESERVED);
  assert.ok(sub && index.byId.has(sub.id));
  assert.equal(isPubliclyAvailable(provider.statusOf(sub.id)), false);
  const selection = createSelection({ provider, index });
  assert.deepEqual(selection.toggle(sub.id), { ok: false, reason: 'unavailable' });
  assert.equal(selection.size, 0);
});

test('importazione abbonamenti tramite id: applica i noti e segnala gli sconosciuti', () => {
  const provider = createDemoInventoryProvider({ seats });
  const free = seats.find(seat => provider.statusOf(seat.id) === SeatStatus.AVAILABLE);
  const result = provider.importSeasonTickets([free.id, 'X-99-9999']);
  assert.deepEqual(result, { applied: 1, unknown: ['X-99-9999'] });
  assert.equal(provider.statusOf(free.id), SeatStatus.SUBSCRIBER_RESERVED);
});

test('la selezione è uno stato separato: limite, toggle e nessuna modifica dell\'inventario', () => {
  const provider = createDemoInventoryProvider({ seats });
  const before = provider.summary();
  const selection = createSelection({ provider, index, maxSeats: 2 });
  const free = seats.filter(seat => provider.statusOf(seat.id) === SeatStatus.AVAILABLE).slice(0, 3);
  assert.equal(selection.toggle(free[0].id).selected, true);
  assert.equal(selection.toggle(free[1].id).selected, true);
  assert.deepEqual(selection.toggle(free[2].id), { ok: false, reason: 'limit' });
  assert.equal(selection.toggle(free[0].id).selected, false);
  assert.deepEqual(provider.summary(), before);
});

test('suggerimenti: blocchi di posti liberi adiacenti nella stessa fila', () => {
  const provider = createDemoInventoryProvider({ seats });
  for (const sector of SECTOR_IDS) {
    const [best] = suggestSeats({ provider, index, sector, count: 3 });
    assert.ok(best, sector);
    const block = best.ids.map(id => index.byId.get(id));
    assert.equal(block.length, 3);
    for (let i = 0; i < 3; i++) { assert.equal(block[i].sector, sector); assert.equal(provider.statusOf(block[i].id), SeatStatus.AVAILABLE); }
    for (let i = 1; i < 3; i++) assert.ok(index.adjacent(block[i - 1], block[i]));
  }
});

test('la mappa del settore usa gli id del modello 3D, senza duplicati né seconda numerazione', () => {
  for (const sector of SECTOR_IDS) for (const tier of ['L', 'U']) {
    const map = buildSectorMap(seats, sector, tier);
    assert.ok(map.cells.length > 300, `${sector}-${tier}`);
    const ids = new Set(map.cells.map(cell => cell.id));
    assert.equal(ids.size, map.cells.length);
    for (const cell of map.cells) assert.ok(index.byId.get(cell.id) === cell.seat);
    const spots = new Set(map.cells.map(cell => `${cell.x.toFixed(1)}|${cell.y}`));
    assert.equal(spots.size, map.cells.length, 'nessuna cella sovrapposta');
  }
});

test('orientamento della mappa: la destra dello spettatore coincide con la destra sulla mappa', () => {
  const map = buildSectorMap(seats, 'west', 'L');                  // west stand looks towards +z: right is -x
  const row = map.cells.filter(cell => cell.seat.row === 5).sort((a, b) => a.x - b.x);
  assert.ok(row[0].seat.x > row[row.length - 1].seat.x);
});
