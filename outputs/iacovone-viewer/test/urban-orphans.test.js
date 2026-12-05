import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { createUrbanPolicy, entityOf } from '../src/urban-filter.js';
import { convexHull, footprintDistance, URBAN_CONFIG } from '../src/urban-policy.js';

/*
 Regression for the V3 defect "balconies and windows floating in the void": the OSM buildings were exported as a body mesh PLUS
 four aggregated meshes (windows, balconies, rails, doors) for all buildings, and the runtime exclusion only dropped the bodies.
 In the V4 professional export every building is ONE logical entity (a single node with one primitive per material).
*/
const GLB = new URL('../public/iacovone-v4-professional-web.glb', import.meta.url).pathname;
const LEGACY = new URL('../public/iacovone-v5-1-web.glb', import.meta.url).pathname;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(GLB);
const nodes = doc.getRoot().listNodes().filter(n => n.getMesh());
const names = nodes.map(n => n.getName());
const buildings = nodes.filter(n => /^URB_building_\d+$/.test(n.getName()));
const OBSOLETE = ['397710646', '397711074', '397711114'];       // 2016 OSM annexes of the pre-renovation stadium (docs/SPATIAL_INTEGRITY_REPORT.md)

const vertsXZ = (node, step = 1) => {                           // real vertices, world space, plan view
  const w = node.getWorldMatrix(), out = [], v = [0, 0, 0];
  for (const prim of node.getMesh().listPrimitives()) { const a = prim.getAttribute('POSITION'); for (let i = 0; i < a.getCount(); i += step) { a.getElement(i, v); out.push([w[0] * v[0] + w[4] * v[1] + w[8] * v[2] + w[12], w[2] * v[0] + w[6] * v[1] + w[10] * v[2] + w[14]]); } }
  return out;
};
const primBox = (node) => {                                      // exact bounds per primitive, from accessor min/max, world space (identity or scaled nodes)
  const w = node.getWorldMatrix(), out = [];
  for (const prim of node.getMesh().listPrimitives()) {
    const a = prim.getAttribute('POSITION'), lo = a.getMin([]), hi = a.getMax([]);
    const pts = [[lo[0], lo[1], lo[2]], [hi[0], hi[1], hi[2]]].map(p => [w[0] * p[0] + w[4] * p[1] + w[8] * p[2] + w[12], w[1] * p[0] + w[5] * p[1] + w[9] * p[2] + w[13], w[2] * p[0] + w[6] * p[1] + w[10] * p[2] + w[14]]);
    out.push({ material: prim.getMaterial()?.getName() ?? '', min: pts[0].map((v, i) => Math.min(v, pts[1][i])), max: pts[0].map((v, i) => Math.max(v, pts[1][i])) });
  }
  return out;
};

test('nessuna mesh aggregata di finestre/balconi/ringhiere/porte: ogni componente vive nel proprio edificio', () => {
  assert.equal(names.filter(n => /^URB_BATCH_/.test(n)).length, 0, 'nessun batch urbano nel GLB');
  assert.equal(names.filter(n => /(_window|_balcony|_rail|_door)\b/.test(n)).length, 0);
  assert.equal(names.filter(n => /^URB_roof_/.test(n)).length, 0, 'tetto incluso nell\'entità edificio');
  const unknown = names.filter(n => n.startsWith('URB_') && !/^URB_(building_\d+|road|sidewalk|walk|parking|terrain|ground|campoB_|pilot_\d+_LOD[012]$|asphalt|backdrop_impostors$|sidewalks$|curbs$)/.test(n));
  assert.deepEqual(unknown, [], 'ogni oggetto urbano è un edificio completo o superficie/viabilità');
  const pilots = new Set(names.map(n => /^URB_pilot_(\d+)_LOD/.exec(n)?.[1]).filter(Boolean)).size;      // V9: 8 buildings rebuilt in Blender as LOD sets
  assert.ok(buildings.length + pilots >= 40 && buildings.length + pilots <= 80, `ambiente compatto: ${buildings.length + pilots} edifici`);
});

test('ogni edificio: finestre, balconi e ringhiere stanno dentro il proprio corpo (nessun componente sospeso)', () => {
  let withParts = 0;
  for (const node of buildings) {
    const prims = primBox(node), parts = prims.filter(p => /URB_(glass|rail)$/.test(p.material) || false), bodyPrims = prims.filter(p => !/URB_(glass|rail)$/.test(p.material));
    assert.ok(bodyPrims.length > 0, `${node.getName()} ha un corpo`);
    if (!parts.length) continue; withParts++;
    const body = { min: [0, 1, 2].map(k => Math.min(...bodyPrims.map(p => p.min[k]))), max: [0, 1, 2].map(k => Math.max(...bodyPrims.map(p => p.max[k]))) };
    for (const part of parts) {
      for (const k of [0, 2]) { assert.ok(part.min[k] >= body.min[k] - 3 && part.max[k] <= body.max[k] + 3, `${node.getName()}: componente fuori impronta (asse ${k})`); }
      assert.ok(part.max[1] <= body.max[1] + 0.6, `${node.getName()}: componente sopra il tetto`);
      assert.ok(part.min[1] >= body.min[1] - 0.1, `${node.getName()}: componente sotto il suolo`);
    }
  }
  assert.ok(withParts > 20, 'la maggior parte degli edifici ha finestre');
});

test('esclusione: nessun edificio attivo entro il margine dallo stadio, gli annessi 2016 non sono nell\'export', () => {
  const stadium = nodes.filter(n => /^(FACADE_|ROOF_|TRUSS_|BASE_V51|ARCH_)/.test(n.getName()));
  const hull = convexHull(stadium.flatMap(n => vertsXZ(n, 40)));
  for (const node of buildings) {
    const fp = convexHull(vertsXZ(node, 4));
    assert.ok(footprintDistance(hull, fp) >= URBAN_CONFIG.exclusionMargin, `${node.getName()} entro la zona di esclusione`);
    assert.ok(!OBSOLETE.includes(node.getName().split('_').pop()));
    assert.ok(node.getExtras().osm_id && /verified/.test(node.getExtras().footprint_evidence), 'impronta tracciabile a OSM');
  }
  const sig = new Set(buildings.map(n => primBox(n).map(b => [...b.min, ...b.max].map(v => v.toFixed(1)).join()).join('|')));
  assert.equal(sig.size, buildings.length, 'nessun edificio duplicato');
});

test('vegetazione, panchine e lampioni non documentati sono fuori dalla scena attiva', () => {
  assert.equal(names.filter(n => /^URB_(tree|hero_tree|bench|promenade)/.test(n)).length, 0);
});

test('un solo asset per scritta, tunnel e bandierine, tutti dal modello Blender; nessuna vecchia scritta bianca', () => {
  const count = n => names.filter(x => x === n).length;
  assert.equal(count('SIGN_IACOVONE_STADIUM'), 1);
  assert.equal(names.filter(n => /^URB_brand_/.test(n)).length, 0);
  assert.equal(count('DETAIL_player_tunnel'), 1); assert.equal(count('DETAIL_corner_flags'), 1);
  assert.equal(count('ARCH_player_tunnel_void'), 0, 'il blocco scuro sostituito dal tunnel');
  const sign = nodes.find(n => n.getName() === 'SIGN_IACOVONE_STADIUM');
  assert.match(sign.getMesh().listPrimitives()[0].getMaterial().getName(), /SignBlue/);
  assert.match(sign.getExtras().evidence, /PROPOSAL/);
});

test('ID dei posti invariati: le file di posti coincidono col modello precedente', async () => {
  const legacy = await io.read(LEGACY);
  const rows = d => d.getRoot().listNodes().map(n => n.getName()).filter(n => /^(Lower|Upper)_ROW_/.test(n)).sort();
  assert.deepEqual(rows(doc), rows(legacy));
  assert.ok(rows(doc).length >= 29);
});

test('regressione V3: escludere un edificio esclude TUTTI i suoi componenti (entità logica)', () => {
  const root = new THREE.Group();
  const facade = new THREE.Mesh(new THREE.BoxGeometry(100, 20, 100), new THREE.MeshBasicMaterial()); facade.name = 'FACADE_test'; root.add(facade);
  const mat = new THREE.MeshBasicMaterial();
  const body = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), mat); body.name = 'URB_building_1'; body.position.set(52, 0, 0);       // overlaps the hull margin
  const balcony = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 2), new THREE.MeshBasicMaterial()); balcony.name = 'URB_building_1_1'; balcony.position.set(70, 3, 0);   // 20 m away from the hull on its own
  const far = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), mat); far.name = 'URB_building_2'; far.position.set(80, 0, 0);
  const group = new THREE.Group(); group.name = 'URB_building_1001'; group.add(body, balcony); root.add(group, far);
  const policy = createUrbanPolicy(root);
  assert.equal(entityOf('URB_building_1_1'), '1');
  assert.equal(policy.decide(body).action, 'drop');
  assert.equal(policy.decide(balcony).action, 'drop', 'il balcone segue il suo edificio');
  assert.equal(policy.decide(far).action, 'keep');
});
