import test from 'node:test';
import assert from 'node:assert/strict';
import { loadItems } from '../scripts/audit/footprints.mjs';
import { convexHull, pointInPolygon, distanceToPolygon, footprintDistance, classifyUrban, isUrbanContext, URBAN_CONFIG } from '../src/urban-policy.js';

const GLB = new URL('../public/iacovone-v5-1-web.glb', import.meta.url).pathname;
const OBSOLETE = ['397710646', '397711074', '397711114'];       // 2016 OSM annexes of the pre-renovation stadium, documented in docs/SPATIAL_INTEGRITY_REPORT.md

test('geometria piana: hull, punto in poligono, distanze', () => {
  const hull = convexHull([[0, 0], [10, 0], [10, 10], [0, 10], [5, 5], [3, 7]]);
  assert.equal(hull.length, 4);
  assert.ok(pointInPolygon(hull, 5, 5) && !pointInPolygon(hull, 11, 5));
  assert.equal(distanceToPolygon(hull, 5, 5), 0);
  assert.ok(Math.abs(distanceToPolygon(hull, 13, 5) - 3) < 1e-9);
  assert.equal(footprintDistance(hull, [[-5, 5], [15, 5], [5, 5.2]]), 0, 'impronta lunga che attraversa il poligono senza vertici dentro');
});

test('classificazione: dentro la zona di esclusione = EXCLUDED, poi zone A/B/C per distanza', () => {
  const hull = [[-10, -10], [10, -10], [10, 10], [-10, 10]];
  assert.equal(classifyUrban('URB_building_1', [[0, 0]], hull).zone, 'EXCLUDED');
  assert.equal(classifyUrban('URB_building_1', [[11, 0]], hull).zone, 'EXCLUDED', 'entro il margine di 3 m');
  assert.equal(classifyUrban('URB_building_1', [[14, 0]], hull).zone, 'A');
  assert.equal(classifyUrban('URB_building_1', [[10 + URBAN_CONFIG.nearMax + 1, 0]], hull).zone, 'B');
  assert.equal(classifyUrban('URB_building_1', [[10 + URBAN_CONFIG.mediumMax + 1, 0]], hull).zone, 'C');
  assert.notEqual(classifyUrban('URB_road_1', [[0, 0]], hull).zone, 'EXCLUDED', 'strade e piazzali non sono edifici da escludere');
});

test('GLB: nessun edificio/albero/panchina attivo interseca lo stadio, e gli esclusi sono solo i dati obsoleti documentati', async () => {
  const items = await loadItems(GLB);
  const stadium = items.filter(i => /^(FACADE_|ROOF_|TRUSS_|BASE_V51|ARCH_)/.test(i.name));
  assert.ok(stadium.length > 10, 'parti dello stadio trovate');
  const hull = convexHull(stadium.flatMap(i => i.pts.map(p => [p[0], p[2]])));
  const excluded = [], active = [];
  for (const item of items) {
    if (!isUrbanContext(item.name)) continue;
    const { zone } = classifyUrban(item.name, item.pts.map(p => [p[0], p[2]]), hull);
    (zone === 'EXCLUDED' ? excluded : active).push(item.name);
  }
  const ids = [...new Set(excluded.map(n => n.split('_').pop()))].sort();
  assert.deepEqual(ids, [...OBSOLETE].sort(), 'esclusi attesi: solo i tre annessi OSM 2016');
  // nessun oggetto attivo di tipo intrusione dentro il perimetro con margine
  for (const item of items.filter(i => active.includes(i.name) && /^URB_(building|roof|tree|hero_tree|bench)/.test(i.name))) {
    assert.ok(footprintDistance(hull, item.pts.map(p => [p[0], p[2]])) >= URBAN_CONFIG.exclusionMargin, `${item.name} fuori zona di esclusione`);
  }
  const buildings = items.filter(i => /^URB_building/.test(i.name));
  const sig = new Set(buildings.map(i => [...i.min, ...i.max].map(v => v.toFixed(1)).join()));
  assert.equal(sig.size, buildings.length, 'nessun edificio duplicato');
});
