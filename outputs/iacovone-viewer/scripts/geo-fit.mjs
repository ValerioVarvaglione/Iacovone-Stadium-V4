/*
 Shared geographic registration (V6 orientation audit).
 Registers the OSM building footprints on the exported building entities with a pure rotation + translation (no reflection allowed) and exposes
 helpers to express any OSM feature in the model's plan frame (three.js: north = +x, east = +z, south = -x, west = -z).
 Used by test/orientation-v6.test.js and scripts/orientation-anchors.mjs.
*/
import { readFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

export const GLB_PATH = process.env.GEO_TEST_GLB ?? new URL('../public/iacovone-v4-professional-web.glb', import.meta.url).pathname;
export const GEO = JSON.parse(readFileSync(new URL('../../iacovone-osm-context-v4.geojson', import.meta.url), 'utf8'));
const LAT0 = 40.4663 * Math.PI / 180, MX = 111320 * Math.cos(LAT0), MY = 110540;
export const ring = f => (f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.coordinates);
export const enuPoint = p => [p[0] * MX, p[1] * MY];
export const enuCentroid = f => { const r = ring(f).slice(0, f.geometry.type === 'Polygon' ? -1 : undefined); return [r.reduce((s, p) => s + p[0], 0) / r.length * MX, r.reduce((s, p) => s + p[1], 0) / r.length * MY]; };
export const featureId = f => String(f.id ?? f.properties['@id']).replace('way/', '');
export const byId = new Map(GEO.features.map(f => [featureId(f), f]));

export async function loadDoc() {
  await MeshoptDecoder.ready;
  return new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(GLB_PATH);
}
export const findNode = (doc, name) => doc.getRoot().listNodes().find(n => n.getName() === name);
export function centroidXYZ(node) {
  const w = node.getWorldMatrix(), v = [0, 0, 0]; let sx = 0, sy = 0, sz = 0, c = 0;
  for (const prim of node.getMesh().listPrimitives()) { const a = prim.getAttribute('POSITION'); for (let i = 0; i < a.getCount(); i++) { a.getElement(i, v); sx += w[0] * v[0] + w[4] * v[1] + w[8] * v[2] + w[12]; sy += w[1] * v[0] + w[5] * v[1] + w[9] * v[2] + w[13]; sz += w[2] * v[0] + w[6] * v[1] + w[10] * v[2] + w[14]; c++; } }
  return [sx / c, sy / c, sz / c];
}

function fitRotation(P) {
  const ca = [0, 1].map(k => P.reduce((s, p) => s + p.a[k], 0) / P.length), cb = [0, 1].map(k => P.reduce((s, p) => s + p.b[k], 0) / P.length);
  let s = 0, c = 0;
  for (const p of P) { const ax = p.a[0] - ca[0], ay = p.a[1] - ca[1], bx = p.b[0] - cb[0], by = p.b[1] - cb[1]; c += ax * bx + ay * by; s += ax * by - ay * bx; }
  const th = Math.atan2(s, c), R = [[Math.cos(th), -Math.sin(th)], [Math.sin(th), Math.cos(th)]];
  const map = p => [R[0][0] * (p[0] - ca[0]) + R[0][1] * (p[1] - ca[1]) + cb[0], R[1][0] * (p[0] - ca[0]) + R[1][1] * (p[1] - ca[1]) + cb[1]];
  const rms = Math.sqrt(P.reduce((q, p) => { const m = map(p.a); return q + (m[0] - p.b[0]) ** 2 + (m[1] - p.b[1]) ** 2; }, 0) / P.length);
  return { thetaDeg: th * 180 / Math.PI, map, rms };
}
/** Returns { fit, pairs, toModel(ENU point) -> {x, z} (three.js plan coordinates) } */
export async function registerContext(doc) {
  const pairs = [];
  for (const f of GEO.features) {
    const n = findNode(doc, `URB_building_${featureId(f)}`) ?? findNode(doc, `URB_pilot_${featureId(f)}_LOD2`);      // V9 pilot/extension buildings: same verified OSM footprint
    if (n && f.properties.building && f.geometry.type === 'Polygon') { const c = centroidXYZ(n); pairs.push({ id: featureId(f), a: enuCentroid(f), b: [c[0], -c[2]] }); }
  }
  const fit = fitRotation(pairs);
  const toModel = p => { const [x, yb] = fit.map(p); return { x, z: -yb }; };
  return { fit, pairs, toModel };
}
/** Compass sector of a plan offset from the pitch centre: dominant axis. */
export const compassOf = ({ x, z }) => (Math.abs(x) >= Math.abs(z) ? (x > 0 ? 'north' : 'south') : (z > 0 ? 'east' : 'west'));
