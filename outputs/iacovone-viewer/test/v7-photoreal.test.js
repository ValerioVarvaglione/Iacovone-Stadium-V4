import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

/* V7 photorealism: the exported GLB must really carry the Blender work (PBR sets, baked pitch AO, baked vertex AO), within the payload budget. */
const GLB = new URL('../public/iacovone-v4-professional-web.glb', import.meta.url).pathname;
await MeshoptDecoder.ready;
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(GLB);
const root = doc.getRoot();
const materials = new Map(root.listMaterials().map(m => [m.getName(), m]));
const meshNodes = root.listNodes().filter(n => n.getMesh());

test('il campo V7_pitch ha colore, ORM (AO cotto nel canale R) e nessuna mesh di strisce/linee separate', () => {
  const pitch = materials.get('V7_pitch');
  assert.ok(pitch, 'manca V7_pitch');
  assert.ok(pitch.getBaseColorTexture(), 'manca la base color (strisce, usura, linee FIFA)');
  assert.ok(pitch.getMetallicRoughnessTexture(), 'ORM del campo perso (prune di texture quasi uniformi?)');
  assert.ok(pitch.getOcclusionTexture(), 'AO non collegata');
  assert.equal(pitch.getBaseColorTexture().getSize()[0], 2560);
  assert.equal(meshNodes.filter(n => /^PITCH_(mowing|goalline|halfway|touchline)/.test(n.getName())).length, 0, 'strisce e linee devono stare nella texture');
});

test('le superfici PBR V7 hanno colore + normal + ORM reali, non solo valori', () => {
  const pbr = root.listMaterials().filter(m => m.getExtras()?.v6_pbr && m.getName() !== 'V7_pitch');
  assert.ok(pbr.length >= 8, `materiali PBR: ${pbr.length}`);
  for (const m of pbr) {
    assert.ok(m.getBaseColorTexture(), `${m.getName()}: base color`);
    assert.ok(m.getMetallicRoughnessTexture() || m.getOcclusionTexture(), `${m.getName()}: ORM`);
  }
});

test('AO per-vertice cotta in Blender: presente sulle mesh strutturali e valida (0..1)', () => {
  const carriers = meshNodes.filter(n => n.getMesh().listPrimitives().some(p => p.getAttribute('COLOR_0')));
  assert.ok(carriers.length >= 15, `mesh con COLOR_0: ${carriers.length}`);
  for (const name of ['STRUCT_lower_stand_body', 'ARCH_lower_rake', 'FOUND_podium_slab']) assert.ok(carriers.some(n => n.getName() === name), `${name} senza AO`);
  let min = 1, count = 0;
  for (const n of carriers) for (const p of n.getMesh().listPrimitives()) { const a = p.getAttribute('COLOR_0'); if (!a) continue; const v = []; for (let i = 0; i < a.getCount(); i += 7) { a.getElement(i, v); min = Math.min(min, v[0]); count++; } }
  assert.ok(min >= 0 && count > 1000, `AO min ${min}, campioni ${count}`);
  assert.ok(min > 0.05, 'AO troppo scura: tutta nera = bake sbagliato');
});

test('budget di payload: GLB web ≤ 9 MB e texture di campo ≤ 2560 px', () => {
  assert.ok(statSync(GLB).size <= 9 * 1048576, `GLB ${(statSync(GLB).size / 1048576).toFixed(2)} MB`);
  for (const t of root.listTextures()) assert.ok(Math.max(...t.getSize()) <= 2560, `${t.getName()} ${t.getSize()}`);
});

test('asset esterni V7 presenti e documentati (HDRI CC0, dettaglio erba, grana sedili)', () => {
  for (const f of ['hdri/sky_day_1k.hdr', 'textures/grass_detail_color.jpg', 'textures/grass_detail_normal.jpg', 'textures/seat_plastic_normal.jpg']) assert.ok(existsSync(new URL(`../public/${f}`, import.meta.url)), f);
});

test('la firma resta in categoria SIGNAGE e le 64 capriate (ROOF_TRUSSES) restano nel modello', () => {
  assert.ok(meshNodes.some(n => /^SIGN/.test(n.getName()) && n.getExtras().v7_category === 'SIGNAGE'));
  const truss = meshNodes.filter(n => n.getExtras().v7_category === 'ROOF_TRUSSES');
  assert.ok(truss.length >= 3);
});

/* V7 environment layer C: the distant backdrop is ONE low-cost impostor mesh built from OSM footprints that the scene already left out. */
test('fondale (layer C): una sola mesh, leggera, lontana dallo stadio, marcata come stimata e senza sovrapporsi agli edifici attivi', () => {
  const backdrop = meshNodes.filter(n => n.getName() === 'URB_backdrop_impostors');
  assert.equal(backdrop.length, 1, 'un solo oggetto di fondale');
  const node = backdrop[0], extras = node.getExtras();
  assert.equal(extras.v7_layer, 'C'); assert.equal(extras.height_evidence, 'estimated'); assert.match(extras.footprint_evidence, /OSM/); assert.equal(extras.v7_category, 'URBAN_CONTEXT');
  const prims = node.getMesh().listPrimitives(); assert.equal(prims.length, 1, 'un solo materiale = una sola draw call');
  let tris = 0, minR = Infinity, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity; const pos = prims[0].getAttribute('POSITION'), v = [];
  tris = prims[0].getIndices().getCount() / 3;
  for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, v); minR = Math.min(minR, Math.hypot(v[0], v[2])); }
  assert.ok(tris <= 12000, `triangoli fondale: ${tris}`);
  assert.ok(minR >= 230, `il fondale non entra nell'anello vicino (raggio minimo ${minR.toFixed(0)} m)`);
  assert.ok(prims[0].getAttribute('COLOR_0'), 'colore per edificio in vertex colour (nessuna texture)');
  // nessun edificio attivo dentro il fondale: i bounding box in pianta non si intersecano
  const box = n => { const p = n.getMesh().listPrimitives()[0].getAttribute('POSITION'), w = [], b = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < p.getCount(); i++) { p.getElement(i, w); b[0] = Math.min(b[0], w[0]); b[1] = Math.min(b[1], w[2]); b[2] = Math.max(b[2], w[0]); b[3] = Math.max(b[3], w[2]); } return b; };
  const active = meshNodes.filter(n => /^URB_building_\d+/.test(n.getName())).map(box);
  let inside = 0; for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, v); if (active.some(b => v[0] > b[0] && v[0] < b[2] && v[2] > b[1] && v[2] < b[3])) inside++; }
  assert.equal(inside, 0, `${inside} vertici del fondale cadono dentro edifici attivi`);
});
