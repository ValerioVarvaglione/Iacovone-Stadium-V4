// Indicative areas (sector → ring → AREA → seats): derived from the seat layout only, never official blocks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSeatLayout } from '../src/seat-layout.js';
import { createSeatIndex, buildSectorMap, SECTOR_IDS } from '../src/seat-map-model.js';
import { createDemoInventoryProvider, SeatStatus } from '../src/inventory.js';
import { createSelection, suggestSeats } from '../src/selection.js';
import { planAreas, areaCountFor, matchingArea, areaStats, areaFootprint, AREA_NOTE, MIN_AREAS, MAX_AREAS } from '../src/areas.js';

const seats = createSeatLayout(), index = createSeatIndex(seats);
const rings = SECTOR_IDS.flatMap(sector => ['L', 'U'].map(tier => [sector, tier]));

test('ogni anello è diviso in 3–6 aree contigue e nessun posto resta fuori o compare due volte', () => {
  for (const [sector, tier] of rings) {
    const plan = planAreas(seats, sector, tier), ring = seats.filter(s => s.sector === sector && s.tier === tier);
    assert.ok(plan.areas.length >= MIN_AREAS && plan.areas.length <= MAX_AREAS, `${sector}/${tier}: ${plan.areas.length} aree`);
    const all = plan.areas.flatMap(a => a.seatIds);
    assert.equal(all.length, ring.length);
    assert.equal(new Set(all).size, ring.length);
    assert.deepEqual(new Set(all), new Set(ring.map(s => s.id)));
  }
});

test('le aree sono fasce laterali contigue, ordinate da sinistra a destra e di dimensione quasi uguale', () => {
  for (const [sector, tier] of rings) {
    const plan = planAreas(seats, sector, tier), sizes = plan.areas.map(a => a.count);
    for (let i = 1; i < plan.areas.length; i++) assert.ok(plan.areas[i - 1].xRange[1] <= plan.areas[i].xRange[0] + 1e-9, `${sector}/${tier}: area ${i} si sovrappone alla precedente`);
    assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1, `${sector}/${tier}: ${sizes}`);
  }
});

test('conteggio aree: circa un’area ogni 350 posti, sempre tra 3 e 6', () => {
  assert.equal(areaCountFor(10), 3); assert.equal(areaCountFor(1000), 3); assert.equal(areaCountFor(1606), 5); assert.equal(areaCountFor(5000), 6);
});

test('nomi neutri: solo "Area n" e una posizione, nessun nome ufficiale inventato', () => {
  for (const [sector, tier] of rings) for (const area of planAreas(seats, sector, tier).areas) {
    assert.match(area.name, /^Area [1-6]$/);
    assert.match(area.label, /^Area [1-6] · (sinistra|centro-sinistra|centro|centro-destra|destra)$/);
  }
  assert.match(AREA_NOTE, /indicative/); assert.match(AREA_NOTE, /non sono blocchi ufficiali/);
});

test('la mappa dell’area contiene solo i posti dell’area, con gli stessi id del modello', () => {
  const plan = planAreas(seats, 'west', 'L'), area = plan.areas[2], map = buildSectorMap(seats, 'west', 'L', new Set(area.seatIds));
  assert.equal(map.cells.length, area.count);
  assert.ok(map.cells.every(cell => index.byId.get(cell.id) === cell.seat));
  assert.ok(map.cells.length < buildSectorMap(seats, 'west', 'L').cells.length / 2);
});

test('cambiando anello si resta nello stesso punto della fila; la scelta di un’area non tocca la selezione', () => {
  const lower = planAreas(seats, 'north', 'L'), upper = planAreas(seats, 'north', 'U');
  assert.equal(matchingArea(upper, 0, lower.areas.length).index, 0);
  assert.equal(matchingArea(upper, lower.areas.length - 1, lower.areas.length).index, upper.areas.length - 1);
  const provider = createDemoInventoryProvider({ seats }), selection = createSelection({ provider, index });
  const free = suggestSeats({ provider, index, sector: 'west', tier: 'L', count: 2, limit: 1 })[0].ids;
  selection.replace(free);
  const stats = areaStats(planAreas(seats, 'west', 'L').areas[0], { provider, selection, availableStatus: SeatStatus.AVAILABLE });
  assert.deepEqual(selection.ids(), free);
  assert.ok(stats.free <= stats.total && stats.free > 0);
});

test('i suggerimenti "Trova" restano dentro l’area scelta', () => {
  const provider = createDemoInventoryProvider({ seats }), area = planAreas(seats, 'east', 'U').areas[4], within = new Set(area.seatIds);
  const options = suggestSeats({ provider, index, sector: 'east', tier: 'U', count: 3, limit: 4, within });
  assert.ok(options.length > 0);
  for (const option of options) assert.ok(option.ids.every(id => within.has(id)));
});

test('contorno dell’area per l’evidenziazione 3D: poligono con almeno 3 punti, in coordinate del modello', () => {
  const fp = areaFootprint(planAreas(seats, 'south', 'L').areas[1], index);
  assert.ok(fp.points.length >= 3 && fp.points.length <= 24 && Number.isFinite(fp.y));
});

test('il flusso è settore → anello → area → posti, con "Passo n di 4" e ritorno reversibile', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), main = readFileSync(new URL('../src/main-premium.js', import.meta.url), 'utf8'), booking = readFileSync(new URL('../src/booking-ui.js', import.meta.url), 'utf8');
  assert.match(html, /data-pane="area"/); assert.match(html, /id="change-area"/);
  assert.equal((html.match(/<div class="sheet-progress"[^>]*>(.*?)<\/div>/s)[1].match(/<i>/g) ?? []).length, 4);
  for (const text of ['Passo 1 di 4', 'Passo 2 di 4', 'Passo 3 di 4', 'Passo 4 di 4']) assert.ok((html + main + booking).includes(text), text);
  assert.doesNotMatch(main + booking, /di 3\b/);
  assert.match(booking, /back\(\) \{ if \(state\.view === 'area'\) return false; setView\(state\.view === 'map' \? 'area' : 'map'\)/);
});

test('la selezione non viene azzerata cambiando settore, anello o area', () => {
  const booking = readFileSync(new URL('../src/booking-ui.js', import.meta.url), 'utf8');
  const open = booking.slice(booking.indexOf('open(sector'), booking.indexOf('setView,\n'));
  assert.doesNotMatch(open, /selection\.clear\(\)/);
  assert.doesNotMatch(booking.slice(booking.indexOf('function setTier'), booking.indexOf('function suggestNow')), /selection\.clear/);
});
