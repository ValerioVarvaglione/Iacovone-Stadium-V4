import test from 'node:test';
import assert from 'node:assert/strict';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { CATEGORIES, GROUPS, HOST_OF, MATRIX, categoryOf, channelOfCategory, groupOf, hostOf, visibleIn } from '../src/visibility-matrix.js';

/* V7: visibility is decided by semantic category + host, never by size, height or position. These tests run on the exported GLB. */
const GLB = new URL('../public/iacovone-v4-professional-web.glb', import.meta.url).pathname;
await MeshoptDecoder.ready;
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(GLB);
const meshNodes = doc.getRoot().listNodes().filter(n => n.getMesh());
const asObject = n => ({ name: n.getName(), userData: n.getExtras() ?? {} });
const byCategory = new Map();
for (const n of meshNodes) { const c = categoryOf(asObject(n)); (byCategory.get(c) ?? byCategory.set(c, []).get(c)).push(n.getName()); }
const MODES = ['explore', 'overview', 'focus', 'drawer', 'eye'];
const SECTOR_MODES = ['overview', 'focus', 'drawer'];

test('le 13 categorie semantiche sono dichiarate e la matrice le elenca tutte, esplicitamente, per ogni modalità', () => {
  assert.deepEqual([...CATEGORIES].sort(), ['FACADE', 'FLOODLIGHTS', 'FOUNDATION', 'GRANDSTANDS', 'PITCH', 'ROOF', 'ROOF_ATTACHMENTS', 'ROOF_TRUSSES', 'SCOREBOARD', 'SEATS', 'SIGNAGE', 'STRUCTURE', 'URBAN_CONTEXT']);
  assert.deepEqual(Object.keys(MATRIX).sort(), [...MODES].sort());
  for (const mode of MODES) assert.deepEqual(Object.keys(MATRIX[mode]).sort(), [...CATEGORIES].sort(), `${mode}: categorie mancanti o in più`);
});

test('ogni mesh esportata ha una categoria semantica scritta da Blender (v7_category) e nessuna resta senza classificazione', () => {
  assert.equal(byCategory.get(null)?.length ?? 0, 0, `mesh senza categoria: ${(byCategory.get(null) ?? []).slice(0, 8)}`);
  const tagged = meshNodes.filter(n => n.getExtras()?.v7_category).length;
  assert.equal(tagged, meshNodes.length, `solo ${tagged}/${meshNodes.length} mesh hanno v7_category`);
  assert.deepEqual([...byCategory.keys()].filter(c => !CATEGORIES.includes(c)), []);
  for (const n of meshNodes) assert.equal(n.getExtras().v7_host, hostOf(n.getExtras().v7_category), `${n.getName()}: v7_host incoerente con la matrice`);
});

test('la struttura portante esiste nel modello: fondazione, pilastri, muro posteriore, corpi degli anelli', () => {
  for (const [category, minimum] of [['FOUNDATION', 2], ['STRUCTURE', 8], ['GRANDSTANDS', 4], ['ROOF', 2], ['ROOF_TRUSSES', 3], ['FLOODLIGHTS', 1], ['SCOREBOARD', 2], ['SIGNAGE', 1], ['PITCH', 3], ['URBAN_CONTEXT', 10]]) assert.ok((byCategory.get(category)?.length ?? 0) >= minimum, `categoria ${category}: ${byCategory.get(category)?.length ?? 0}`);
  for (const name of ['FOUND_podium_slab', 'STRUCT_outer_piers', 'STRUCT_outer_lintel', 'STRUCT_rear_wall', 'STRUCT_lower_stand_body', 'STRUCT_upper_stand_wedge', 'STRUCT_upper_back_wall', 'STRUCT_mezzanine_slab']) assert.ok(meshNodes.some(n => n.getName() === name), `manca ${name}`);
});

test('modalità settore: spariscono soltanto gli elementi che coprono le tribune; fondazioni, struttura, tribune, posti, campo e contesto restano', () => {
  const HIDDEN = ['FACADE', 'FLOODLIGHTS', 'ROOF', 'ROOF_ATTACHMENTS', 'ROOF_TRUSSES', 'SCOREBOARD', 'SIGNAGE'];
  const ALWAYS = ['FOUNDATION', 'GRANDSTANDS', 'PITCH', 'SEATS', 'STRUCTURE', 'URBAN_CONTEXT'];
  for (const mode of SECTOR_MODES) {
    assert.deepEqual(CATEGORIES.filter(c => !visibleIn(c, mode)).sort(), HIDDEN, `${mode}: nascosti diversi dall'atteso`);
    for (const c of ALWAYS) assert.equal(MATRIX[mode][c], 1, `${mode}: ${c} deve restare visibile`);
  }
  for (const c of ALWAYS) for (const mode of MODES) assert.equal(channelOfCategory(c), null, `${c} non deve avere un canale di dissolvenza (${mode})`);
});

test('esplora e vista dal posto: tutto visibile', () => {
  for (const mode of ['explore', 'eye']) for (const c of CATEGORIES) assert.equal(visibleIn(c, mode), true, `${mode}/${c}`);
});

test('ciò che è appeso segue la visibilità del suo ospite in ogni modalità (nessuna geometria sospesa)', () => {
  for (const [hung, host] of Object.entries(HOST_OF)) {
    assert.ok(CATEGORIES.includes(host) && !HOST_OF[host], `${hung}: l'ospite ${host} deve essere una categoria portante`);
    for (const mode of MODES) assert.equal(MATRIX[mode][hung], MATRIX[mode][host], `${mode}: ${hung} deve seguire ${host}`);
  }
  assert.equal(HOST_OF.SCOREBOARD, 'ROOF'); assert.equal(HOST_OF.FLOODLIGHTS, 'ROOF'); assert.equal(HOST_OF.SIGNAGE, 'FACADE');
});

test('tabellone LED, riflettori e lettere esterne hanno la categoria giusta nel GLB (non per altezza)', () => {
  const find = rx => meshNodes.filter(n => rx.test(n.getName()));
  for (const n of find(/^SIGN_screen/)) { assert.equal(n.getExtras().v7_category, 'SCOREBOARD', n.getName()); assert.equal(n.getExtras().v7_host, 'ROOF'); }
  assert.ok(find(/^SIGN_screen/).length >= 2);
  for (const n of find(/^LIGHT_V4_floodlight/)) assert.equal(n.getExtras().v7_category, 'FLOODLIGHTS', n.getName());
  for (const n of meshNodes.filter(n => /^SIGN(?!_screen)/.test(n.getName()))) assert.equal(n.getExtras().v7_category, 'SIGNAGE', n.getName());
  for (const n of find(/^TRUSS_V6/)) assert.equal(n.getExtras().v7_category, 'ROOF_TRUSSES', n.getName());
});

test('zoccolo, vetrata e riflesso del vetro (piano terra) sono STRUCTURE: restano in modalità settore; il rivestimento è FACADE', () => {
  for (const name of ['FACADE_base_plinth', 'FACADE_dark_glazing', 'FACADE_glass_reveal']) assert.equal(categoryOf({ name, userData: {} }), 'STRUCTURE');
  assert.equal(categoryOf({ name: 'FACADE_V51_panels', userData: {} }), 'FACADE');
});

test('compatibilità: i gruppi fini V6 restano mappati e il fallback per nome riproduce le categorie', () => {
  assert.ok(GROUPS.length >= 13);
  assert.equal(categoryOf({ name: 'LIGHT_V4_floodlight_gantries', userData: {} }), 'FLOODLIGHTS');
  assert.equal(categoryOf({ name: 'SIGN_screen_body', userData: {} }), 'SCOREBOARD');
  assert.equal(categoryOf({ name: 'SIGN_letters', userData: {} }), 'SIGNAGE');
  assert.equal(groupOf({ name: 'ROOF_V51_panels', userData: {} }), 'roof');
});
