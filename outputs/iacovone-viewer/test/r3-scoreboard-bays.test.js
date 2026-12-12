// R3: the upper-ring seats inside the two scoreboard volumes keep their ids but are never sellable (BLOCKED = «Non vendibile»).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeatLayout } from '../src/seat-layout.js';
import { scoreboardBaySeats, SCOREBOARD_BAYS } from '../src/scoreboard-bays.js';
import { createDemoInventoryProvider, SeatStatus } from '../src/inventory.js';

const seats = createSeatLayout();
const bay = scoreboardBaySeats(seats);

test('R3 tabelloni: poche sedute dell\'anello superiore cadono nei due volumi (una trentina), tutte tier U, in entrambi gli estremi', () => {
  assert.ok(bay.size >= 20 && bay.size <= 60, `numero di sedute coinvolte: ${bay.size}`);
  const tags = new Set(bay.values()); assert.deepEqual([...tags].sort(), ['NE', 'SE']);
  for (const id of bay.keys()) assert.equal(seats.find(s => s.id === id).tier, 'U');
  for (const [id, tag] of bay) { const s = seats.find(x => x.id === id); assert.ok(Math.hypot(s.x - SCOREBOARD_BAYS[tag].x, s.z - SCOREBOARD_BAYS[tag].z) < 12, `${id} vicino al tabellone ${tag}`); }
});

test('R3 tabelloni: gli id restano (nessuna seduta eliminata), lo stato è BLOCKED con motivo, il totale non cambia, l\'import abbonati non le tocca', () => {
  const provider = createDemoInventoryProvider({ seats, subscriberIds: [...bay.keys()] });
  for (const id of bay.keys()) { assert.equal(provider.statusOf(id), SeatStatus.BLOCKED); assert.match(provider.reasonOf(id), /tabellone/); }
  const total = Object.values(provider.summary()).reduce((a, b) => a + b, 0);
  assert.equal(total, seats.length, 'stesso numero di posti: nessun id eliminato');
  const other = seats.find(s => !bay.has(s.id) && s.tier === 'L'); assert.equal(provider.reasonOf(other.id), null);
  assert.equal(seats.length, 15512, 'inventario dimostrativo: 15512 id come prima');
});
