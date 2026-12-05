import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { SECTOR_LABEL } from '../src/seat-map-model.js';

/*
 Sector-orientation audit (docs/SECTOR_ORIENTATION_AUDIT.md). The compass names of the stands must be true in the world, not just in the camera framing.
 Frame of the model (three.js, Y up): north = +x, east = +z, south = -x, west = -z — a RIGHT-handed world (north × up = east).
 The test registers the OSM building footprints on the exported building entities with a pure rotation + translation (no reflection allowed): if the
 urban context were mirrored (as in V3/V4.0) the residual would be hundreds of metres. It then checks the OSM-named grandstands and Campo B against the sector keys.
*/
const GLB = process.env.GEO_TEST_GLB ?? new URL('../public/iacovone-v4-professional-web.glb', import.meta.url).pathname;   // override: negative control against the pre-fix export
const GEO = JSON.parse(readFileSync(new URL('../../iacovone-osm-context-v4.geojson', import.meta.url), 'utf8'));
await MeshoptDecoder.ready;
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(GLB);
const node = name => doc.getRoot().listNodes().find(n => n.getName() === name);

const centroidXZ = n => {
  const w = n.getWorldMatrix(), v = [0, 0, 0]; let sx = 0, sz = 0, c = 0;
  for (const prim of n.getMesh().listPrimitives()) { const a = prim.getAttribute('POSITION'); for (let i = 0; i < a.getCount(); i++) { a.getElement(i, v); sx += w[0] * v[0] + w[4] * v[1] + w[8] * v[2] + w[12]; sz += w[2] * v[0] + w[6] * v[1] + w[10] * v[2] + w[14]; c++; } }
  return [sx / c, sz / c];
};
const ring = f => (f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.coordinates);
const LAT0 = 40.4663 * Math.PI / 180, MX = 111320 * Math.cos(LAT0), MY = 110540;      // metres per degree around Taranto
const enu = f => { const r = ring(f).slice(0, f.geometry.type === 'Polygon' ? -1 : undefined); return [r.reduce((s, p) => s + p[0], 0) / r.length * MX, r.reduce((s, p) => s + p[1], 0) / r.length * MY]; };
const byId = new Map(GEO.features.map(f => [f.id ?? f.properties['@id'], f]));

// pairs: OSM (E, N) -> model plan frame (x, y_blender = -z): both right-handed, so a proper rotation must map one onto the other
const pairs = [];
for (const f of GEO.features) {
  const id = String(f.id ?? f.properties['@id']).replace('way/', '');
  const n = node(`URB_building_${id}`) ?? node(`URB_pilot_${id}_LOD2`);      // V9: the 8 pilot/extension buildings ship as URB_pilot_<id>_LOD* on the same verified footprint
  if (n && f.properties.building && f.geometry.type === 'Polygon') { const [x, z] = centroidXZ(n); pairs.push({ id, a: enu(f), b: [x, -z] }); }
}
function fitRotation(P) {                                      // 2D Procrustes, rotation + translation only
  const ca = [0, 1].map(k => P.reduce((s, p) => s + p.a[k], 0) / P.length), cb = [0, 1].map(k => P.reduce((s, p) => s + p.b[k], 0) / P.length);
  let s = 0, c = 0;
  for (const p of P) { const ax = p.a[0] - ca[0], ay = p.a[1] - ca[1], bx = p.b[0] - cb[0], by = p.b[1] - cb[1]; c += ax * bx + ay * by; s += ax * by - ay * bx; }
  const th = Math.atan2(s, c), R = [[Math.cos(th), -Math.sin(th)], [Math.sin(th), Math.cos(th)]];
  const map = p => [R[0][0] * (p[0] - ca[0]) + R[0][1] * (p[1] - ca[1]) + cb[0], R[1][0] * (p[0] - ca[0]) + R[1][1] * (p[1] - ca[1]) + cb[1]];
  const rms = Math.sqrt(P.reduce((q, p) => { const m = map(p.a); return q + (m[0] - p.b[0]) ** 2 + (m[1] - p.b[1]) ** 2; }, 0) / P.length);
  return { th: th * 180 / Math.PI, map, rms };
}
const fit = fitRotation(pairs);
const toModel = f => { const [x, yb] = fit.map(enu(f)); return { x, z: -yb }; };       // three.js plan coordinates
const stand = name => toModel(GEO.features.find(f => f.properties.name === name && f.properties.building === 'grandstand'));
const campoB = toModel(byId.get('way/85729793')), pitchOsm = toModel(byId.get('way/298330262'));

test('il contesto OSM si registra sul modello con la sola rotazione (nessuna riflessione): niente mondo speculare', t => {
  const fmt = o => `(${o.x.toFixed(0)}, ${o.z.toFixed(0)})`;
  t.diagnostic(`edifici abbinati ${pairs.length}, RMS ${fit.rms.toFixed(2)} m, rotazione ${fit.th.toFixed(1)}°; Curva Nord ${fmt(stand('Curva Nord'))} Curva Sud ${fmt(stand('Curva Sud'))} Gradinata Est ${fmt(stand('Gradinata Est'))} Tribuna ${fmt(stand('Tribuna'))} Campo B ${fmt(campoB)} (x, z three.js)`);
  assert.ok(pairs.length >= 60, `edifici abbinati: ${pairs.length}`);
  assert.ok(fit.rms < 12, `scarto RMS ${fit.rms.toFixed(1)} m: il contesto non coincide con l'OSM (rotazione ${fit.th.toFixed(1)}°)`);
});

test('asse del campo: il lungo asse del terreno OSM coincide con la X del modello, che punta a nord (±12°)', () => {
  // OSM north in model plan = direction of +N after the fit
  const a = fit.map([0, 0]), b = fit.map([0, 100]);
  const northAngle = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;      // in the (x, y_blender) plane; 0° = +x
  assert.ok(Math.abs(northAngle) < 12, `il nord geografico forma ${northAngle.toFixed(1)}° con +x`);
});

test('le tribune nominate in OSM stanno dal lato dei rispettivi settori: Curva Nord +x, Curva Sud -x, Tribuna Est +z, Tribuna Ovest -z', () => {
  const north = stand('Curva Nord'), south = stand('Curva Sud'), east = stand('Gradinata Est'), west = stand('Tribuna');
  assert.ok(north.x > 40 && Math.abs(north.z) < 70, JSON.stringify(north));
  assert.ok(south.x < -40 && Math.abs(south.z) < 70, JSON.stringify(south));
  assert.ok(east.z > 25 && Math.abs(east.x) < 70, `Gradinata Est ${JSON.stringify(east)}`);
  assert.ok(west.z < -25 && Math.abs(west.x) < 70, `Tribuna ${JSON.stringify(west)}`);
});

test('Campo B (OSM way 85729793) è a est del terreno principale, quindi sul lato +z dove sta il settore "east"', () => {
  assert.ok(campoB.z - pitchOsm.z > 90, `Campo B ${JSON.stringify(campoB)} rispetto al campo ${JSON.stringify(pitchOsm)}`);
  const turf = centroidXZ(node('URB_campoB_turf'));
  assert.ok(turf[1] > 90, `la mesh di Campo B è a z=${turf[1].toFixed(1)}`);
  assert.ok(Math.abs(turf[1] - (campoB.z)) < 25 && Math.abs(turf[0] - campoB.x) < 25, 'la mesh di Campo B coincide con la sua impronta OSM entro 25 m');
});

test('le etichette pubbliche dei settori corrispondono ai lati verificati (east = +z = Tribuna Est, west = -z = Tribuna Ovest)', () => {
  assert.equal(SECTOR_LABEL.east, 'Tribuna Est');
  assert.equal(SECTOR_LABEL.west, 'Tribuna Ovest');
  assert.equal(SECTOR_LABEL.north, 'Curva Nord');
  assert.equal(SECTOR_LABEL.south, 'Curva Sud');
});
