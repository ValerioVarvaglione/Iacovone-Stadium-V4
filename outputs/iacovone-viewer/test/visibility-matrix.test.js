import test from 'node:test';
import assert from 'node:assert/strict';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { GROUPS, MATRIX, groupOf, visibleIn, channelOf } from '../src/visibility-matrix.js';

/* V6 P0: in sector mode only the roof system and the cladding skin may disappear; foundations, pillars, walls and stand bodies must stay. */
const GLB = new URL('../public/iacovone-v4-professional-web.glb', import.meta.url).pathname;
await MeshoptDecoder.ready;
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(GLB);
const meshNodes = doc.getRoot().listNodes().filter(n => n.getMesh());
const asObject = n => ({ name: n.getName(), userData: n.getExtras() ?? {} });
const byGroup = new Map();
for (const n of meshNodes) { const g = groupOf(asObject(n)); (byGroup.get(g) ?? byGroup.set(g, []).get(g)).push(n.getName()); }

test('ogni mesh esportata appartiene a un gruppo strutturale dichiarato (nessuna mesh senza classificazione)', () => {
  const unknown = [...byGroup.keys()].filter(g => !GROUPS.includes(g));
  assert.deepEqual(unknown, [], `gruppi non dichiarati: ${unknown}`);
  assert.equal(byGroup.get(null)?.length ?? 0, 0, `mesh senza gruppo: ${(byGroup.get(null) ?? []).slice(0, 8)}`);
});

test('il gruppo è scritto da Blender (extras v6_group), non dedotto dal nome', () => {
  const tagged = meshNodes.filter(n => n.getExtras()?.v6_group).length;
  assert.ok(tagged >= meshNodes.length * 0.9, `solo ${tagged}/${meshNodes.length} mesh hanno v6_group`);
});

test('la struttura portante esiste nel modello: fondazione, pilastri, muro posteriore, corpi degli anelli', () => {
  for (const [group, minimum] of [['foundation', 2], ['pillars', 1], ['structure', 3], ['lower_stand', 1], ['upper_stand', 3]]) assert.ok((byGroup.get(group)?.length ?? 0) >= minimum, `gruppo ${group}: ${byGroup.get(group)?.length ?? 0}`);
  for (const name of ['FOUND_podium_slab', 'STRUCT_outer_piers', 'STRUCT_outer_lintel', 'STRUCT_rear_wall', 'STRUCT_lower_stand_body', 'STRUCT_upper_stand_wedge', 'STRUCT_upper_back_wall', 'STRUCT_mezzanine_slab']) assert.ok(meshNodes.some(n => n.getName() === name), `manca ${name}`);
});

test('modalità settore: spariscono solo tetto, tralicci e rivestimento; tutto il resto della struttura resta visibile', () => {
  for (const key of ['overview', 'focus', 'drawer']) {
    const hidden = GROUPS.filter(g => !visibleIn(g, key)).sort();
    assert.deepEqual(hidden, ['facade_skin', 'roof', 'trusses'], `${key}: nascosti ${hidden}`);
  }
  for (const g of ['foundation', 'structure', 'pillars', 'lower_stand', 'upper_stand', 'envelope_base', 'seats', 'accesses', 'pitch', 'urban']) assert.equal(channelOf(g), null, `${g} non deve avere un canale di dissolvenza`);
});

test('zoccolo, vetrata e riflesso del vetro (piano terra) non sono più rivestimento: restano in modalità settore', () => {
  for (const name of ['FACADE_base_plinth', 'FACADE_dark_glazing', 'FACADE_glass_reveal']) assert.equal(groupOf({ name, userData: {} }), 'envelope_base');
  assert.equal(groupOf({ name: 'FACADE_V51_panels', userData: {} }), 'facade_skin');
  assert.equal(groupOf({ name: 'LIGHT_V4_floodlight_gantries', userData: {} }), 'trusses');
});

test('esploratore: tutto visibile; la matrice copre tutte le chiavi di camera del viewer', () => {
  assert.deepEqual(Object.keys(MATRIX).sort(), ['drawer', 'explore', 'eye', 'focus', 'overview']);
  for (const g of GROUPS) assert.ok(visibleIn(g, 'explore'));
});

test('nessuna geometria sospesa in modalità settore: ciò che è appeso al tetto (tabellone LED) sparisce con tetto e tralicci', () => {
  const screens = meshNodes.filter(n => /^SIGN_screen/.test(n.getName()));
  assert.ok(screens.length >= 2, 'tabellone LED presente');
  for (const n of screens) { const g = groupOf(asObject(n)); assert.equal(channelOf(g), 'roof', `${n.getName()} è nel gruppo ${g}`); assert.equal(visibleIn(g, 'focus'), false); assert.equal(visibleIn(g, 'explore'), true); }
  // generic guard: every mesh above 20 m that is not part of the roof/skin channels must have a structural body under it in the same group family (stand bodies, back wall)
  const high = meshNodes.filter(n => { const g = groupOf(asObject(n)); if (channelOf(g)) return false; if (['seats', 'urban', 'pitch', 'accesses'].includes(g)) return false; const acc = n.getMesh().listPrimitives()[0].getAttribute('POSITION'); const w = n.getWorldMatrix(), v = [0, 0, 0]; let min = Infinity; for (let i = 0; i < acc.getCount(); i++) { acc.getElement(i, v); min = Math.min(min, w[1] * v[0] + w[5] * v[1] + w[9] * v[2] + w[13]); } return min > 20; });
  assert.deepEqual(high.map(n => n.getName()), [], `oggetti sopra i 20 m che restano in modalità settore: ${high.map(n => n.getName())}`);
});
