import test from 'node:test';
import assert from 'node:assert/strict';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { nextLevel, HYSTERESIS, PILOT_NAME } from '../src/lod-pilot.js';

/* V9 building pilot (Blender stage16): estimated reconstruction of 8 OSM footprints, LOD0 only for the pilot, never merged into urban batches. */
await MeshoptDecoder.ready;
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(new URL('../public/iacovone-v4-professional-web.glb', import.meta.url).pathname);
const nodes = doc.getRoot().listNodes().filter(n => n.getMesh() && PILOT_NAME.test(n.getName()));
const tris = n => n.getMesh().listPrimitives().reduce((t, p) => t + p.getIndices().getCount() / 3, 0);
const ids = [...new Set(nodes.map(n => PILOT_NAME.exec(n.getName())[1]))];

test('V9 pilot: otto edifici, LOD2 sempre presente, LOD0 solo per il pilota', () => {
  assert.equal(ids.length, 8);
  for (const id of ids) {
    const levels = nodes.filter(n => n.getName().startsWith(`URB_pilot_${id}_`)).map(n => Number(PILOT_NAME.exec(n.getName())[2]));
    assert.ok(levels.includes(1) && levels.includes(2), `${id}: LOD1+LOD2`);
  }
  assert.equal(nodes.filter(n => /_LOD0/.test(n.getName())).length, 1, 'un solo LOD0 (pilota)');
});

test('V9 pilot: ricostruzione STIMATA, impronta verificata OSM, mai presentata come replica', () => {
  for (const n of nodes) {
    const x = n.getExtras();
    assert.equal(x.evidence, 'estimated', n.getName());
    assert.equal(x.v7_category, 'URBAN_CONTEXT', n.getName());
    assert.ok(typeof x.v9_lod_max_m === 'number', `${n.getName()} soglia LOD nel modello`);
  }
});

test('V9 pilot: budget triangoli per livello', () => {
  const budget = { 0: 9000, 1: 5200, 2: 300 };
  for (const n of nodes) { const lod = Number(PILOT_NAME.exec(n.getName())[2]); assert.ok(tris(n) <= budget[lod], `${n.getName()} ${tris(n)} tri`); }
  const worstScene = ids.reduce((t, id) => t + Math.min(...nodes.filter(n => n.getName().startsWith(`URB_pilot_${id}_`)).map(tris)), 0);
  assert.ok(worstScene < 1200, `tutti a LOD2 < 1200 tri (${worstScene})`);
});

test('V9 pilot LOD: isteresi ±7 %, nessun flicker intorno alla soglia, livelli sparsi ammessi', () => {
  const max = [280, 520, Infinity];
  assert.equal(nextLevel(0, 281, max), 0, 'dentro la banda resta LOD0');
  assert.equal(nextLevel(0, 280 * (1 + HYSTERESIS) + 1, max), 1);
  assert.equal(nextLevel(1, 279, max), 1, 'tornando indietro nella banda resta LOD1');
  assert.equal(nextLevel(1, 280 * (1 - HYSTERESIS) - 1, max), 0);
  assert.equal(nextLevel(0, 5000, max), 2, 'salta direttamente al livello lontano');
  assert.equal(nextLevel(0, 400, [460, Infinity]), 0);
  assert.equal(nextLevel(0, 600, [460, Infinity]), 1);
});

/* Small structures (stage5 sheds/kiosks/substations, height 3.0-4.0 m ESTIMATED on VERIFIED OSM footprints): one light level that stays in the normal urban batches. */
const allNodes = doc.getRoot().listNodes().filter(n => n.getMesh());
const small = allNodes.filter(n => n.getExtras().v9_small === true);

test('V9 strutture piccole: dettaglio (zoccolo, porta, finestra/griglia, solaio con gocciolatoio) senza costo di draw call', () => {
  assert.ok(small.length >= 16, `${small.length} strutture`);
  for (const n of small) {
    assert.match(n.getName(), /^URB_building_\d+$/, 'restano edifici urbani ordinari: finiscono nei batch, nessuna draw call in più');
    assert.equal(n.getExtras().evidence, 'estimated'); assert.match(String(n.getExtras().footprint_evidence), /verified/);
    assert.ok(tris(n) >= 20 && tris(n) <= 130, `${n.getName()} ${tris(n)} tri`);
    assert.ok(n.getExtras().height_m <= 4.0);
  }
  assert.equal(small.filter(n => PILOT_NAME.test(n.getName())).length, 0);
});
