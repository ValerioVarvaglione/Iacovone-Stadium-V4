import test from 'node:test';
import assert from 'node:assert/strict';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

/* V9 live-build regression: the ground must be a clean, non-overlapping surface set. */
await MeshoptDecoder.ready;
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(new URL('../public/iacovone-v4-professional-web.glb', import.meta.url).pathname);
const nodes = doc.getRoot().listNodes().filter(n => n.getMesh());
const byName = name => nodes.find(n => n.getName() === name);
const tris = n => n.getMesh().listPrimitives().reduce((t, p) => t + p.getIndices().getCount() / 3, 0);

test('V9: le strisce stradali indipendenti non esistono più: una sola superficie carrabile', () => {
  assert.equal(nodes.filter(n => /^URB_road_/.test(n.getName())).length, 0, 'nessun URB_road_* per singola via');
  assert.equal(nodes.filter(n => n.getName() === 'URB_sidewalks' || n.getName() === 'URB_curbs').length, 0, 'marciapiedi a tratti rimossi');
  for (const name of ['URB_ground_asphalt', 'URB_ground_walk', 'URB_ground_kerb', 'URB_ground_footways', 'URB_ground_markings']) {
    const node = byName(name); assert.ok(node, name);
    assert.equal(node.getExtras().v7_category, 'URBAN_CONTEXT', name); assert.equal(node.getExtras().evidence, 'estimated', name);
  }
});

test('V9: budget triangoli del terreno urbano (asfalto + marciapiedi + cordoli + terreno graduato)', () => {
  const ground = ['URB_ground_asphalt', 'URB_ground_walk', 'URB_ground_kerb', 'URB_ground_footways', 'URB_ground_markings', 'URB_terrain'].reduce((t, n) => t + tris(byName(n)), 0);
  assert.ok(ground < 48000, `${ground} tri`);
});

test('V9: il terreno è graduato (non più un parallelepipedo di 8 vertici) e porta il colore macro baked', () => {
  const terrain = byName('URB_terrain'); const prim = terrain.getMesh().listPrimitives()[0];
  assert.ok(prim.getAttribute('POSITION').getCount() > 5000, 'terreno a griglia');
  assert.ok(prim.getAttribute('COLOR_0'), 'colore macro baked in COLOR_0');
  const color = prim.getAttribute('COLOR_0'); let max = 0; const e = []; for (let i = 0; i < color.getCount(); i += 7) { color.getElement(i, e); max = Math.max(max, e[0], e[1], e[2]); }
  assert.ok(max <= 1.0001, 'il colore baked moltiplica soltanto (mai più chiaro dell\'albedo)');
});

test('V9: nessun triangolo isolato di piazzale: ENV_asphalt_forecourt è un unico corpo connesso', () => {
  const node = byName('ENV_asphalt_forecourt'); const prim = node.getMesh().listPrimitives()[0];
  const idx = prim.getIndices().getArray(), pos = prim.getAttribute('POSITION').getArray();
  // union-find on shared (rounded) vertex positions
  const key = i => `${pos[3 * i].toFixed(2)}|${pos[3 * i + 1].toFixed(2)}|${pos[3 * i + 2].toFixed(2)}`;
  const parent = new Map(); const find = a => { while (parent.get(a) !== a) { parent.set(a, parent.get(parent.get(a))); a = parent.get(a); } return a; };
  for (let t = 0; t < idx.length; t += 3) { const ks = [key(idx[t]), key(idx[t + 1]), key(idx[t + 2])]; for (const k of ks) if (!parent.has(k)) parent.set(k, k); parent.set(find(ks[1]), find(ks[0])); parent.set(find(ks[2]), find(ks[0])); }
  const roots = new Set([...parent.keys()].map(find));
  assert.equal(roots.size, 1, `${roots.size} corpi separati`);
});
