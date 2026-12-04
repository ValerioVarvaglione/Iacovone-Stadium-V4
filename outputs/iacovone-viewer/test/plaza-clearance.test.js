import test from 'node:test';
import assert from 'node:assert/strict';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { convexHull } from '../src/urban-policy.js';

/* The asphalt plaza around the stadium (V5.1 slab, ±123 × ±96 m) must not run under buildings or under Campo B (stage1b_geo_mirror.py trims it). */
await MeshoptDecoder.ready;
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(new URL('../public/iacovone-v4-professional-web.glb', import.meta.url).pathname);
const nodes = doc.getRoot().listNodes().filter(n => n.getMesh());
const plan = node => { const w = node.getWorldMatrix(), v = [0, 0, 0], out = []; for (const prim of node.getMesh().listPrimitives()) { const a = prim.getAttribute('POSITION'); for (let i = 0; i < a.getCount(); i++) { a.getElement(i, v); out.push([w[0] * v[0] + w[4] * v[1] + w[8] * v[2] + w[12], w[2] * v[0] + w[6] * v[1] + w[10] * v[2] + w[14]]); } } return out; };
const inside = (poly, [x, z]) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const plaza = nodes.find(n => n.getName() === 'ENV_asphalt_forecourt');
const plazaPts = plan(plaza);

test('il piazzale non passa sotto nessun edificio attivo', () => {
  const offenders = [];
  for (const n of nodes.filter(n => /^URB_building_\d+$/.test(n.getName()))) {
    const hull = convexHull(plan(n).map(([x, z]) => ({ x, z })).map(p => [p.x, p.z]));
    if (plazaPts.some(p => inside(hull, p))) offenders.push(n.getName());
  }
  assert.deepEqual(offenders, []);
});

test('il piazzale resta ad almeno 3 m dalla recinzione di Campo B', () => {
  const fence = nodes.filter(n => n.getName().startsWith('URB_campoB_fence')).flatMap(plan), edge = Math.min(...fence.map(p => p[1]));
  assert.ok(edge > 60, `recinzione di Campo B a z=${edge}`);
  const maxZ = Math.max(...plazaPts.filter(p => p[0] > -91 && p[0] < 16).map(p => p[1]));
  assert.ok(maxZ <= edge - 3 + 1e-6, `il piazzale arriva a z=${maxZ.toFixed(1)}, la recinzione a z=${edge.toFixed(1)}`);
});
