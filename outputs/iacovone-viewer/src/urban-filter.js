import * as THREE from 'three';
import { convexHull, classifyUrban, URBAN_CONFIG } from './urban-policy.js';

const STADIUM_PARTS = /^(FACADE_|ROOF_|TRUSS_|BASE_V51|ARCH_)/;
const point = new THREE.Vector3();

/** Plan-view convex hull of the stadium body, from the world-space vertices of its architectural meshes. */
export function stadiumHull(root) {
  root.updateMatrixWorld(true);
  const pts = [];
  root.traverse(object => {
    if (!object.isMesh || !STADIUM_PARTS.test(object.name)) return;
    const position = object.geometry.attributes.position, step = Math.max(1, Math.floor(position.count / 500));
    for (let i = 0; i < position.count; i += step) { point.fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld); pts.push([point.x, point.z]); }
  });
  return convexHull(pts);
}

/** Footprint sample (plan view, world space) of an urban mesh. */
export function footprintOf(object, limit = 160) {
  const position = object.geometry.attributes.position, step = Math.max(1, Math.floor(position.count / limit)), pts = [];
  for (let i = 0; i < position.count; i += step) { point.fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld); pts.push([point.x, point.z]); }
  return pts;
}

/**
 * Returns the `decide` callback for batchUrban: drops objects inside the exclusion zone (obsolete pre-renovation data)
 * and everything beyond the medium environment (background zone C), and records the classification.
 */
/** OSM id of the building a mesh belongs to (body, roof, windows… share one id), or null. */
export const entityOf = name => /^URB_(?:building|roof)_(\d+)/.exec(name)?.[1] ?? null;

export function createUrbanPolicy(root, config = URBAN_CONFIG) {
  const hull = stadiumHull(root), report = { hull, config, excluded: [], zones: { A: 0, B: 0, C: 0 }, kept: 0 };
  // A building is ONE logical entity: every mesh that carries its id (primitives per material, roof, any leftover component)
  // gets the verdict of the whole footprint, so excluding a building can never leave windows or balconies behind.
  root.updateMatrixWorld(true);
  const entities = new Map();
  root.traverse(object => { const id = object.isMesh && entityOf(object.name); if (id) (entities.get(id) ?? entities.set(id, []).get(id)).push(object); });
  const entityFootprint = id => entities.get(id).flatMap(mesh => footprintOf(mesh, 80));
  const decide = object => {
    if (!object.name.startsWith('URB_') || object.name.startsWith('URB_brand_') || object.name.startsWith('URB_campoB_')) return null;
    if (/^URB_terrain/.test(object.name) || /^URB_pilot_/.test(object.name)) return null;
    const id = entityOf(object.name);
    const { zone, distance } = classifyUrban(object.name, id ? entityFootprint(id) : footprintOf(object), hull, config);
    if (zone === 'EXCLUDED') { report.excluded.push({ name: object.name, distance: +distance.toFixed(1) }); return { action: 'drop', zone, distance }; }
    report.zones[zone]++;
    if (zone === 'C') return { action: 'drop', zone, distance };
    report.kept++;
    return { action: 'keep', zone, distance };
  };
  return { decide, report, hull };
}
