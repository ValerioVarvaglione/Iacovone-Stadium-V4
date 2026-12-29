// NX · Loads the venue model (R3 GLB, geometry untouched) and classifies its meshes by name prefix. The classification is config-driven (venue.model.groups) so another venue brings its own prefixes.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export const IACOVONE_GROUPS = {
  occluders: /^(STRUCT_|ARCH_|FOUND_|V10I_truss|V10I_roof|ROOF_V10|FACADE_V10|TRUSS_V51|V10SB_|V10I_front|V10I_aisle|V10I_lip|V10I_back|DETAIL_player_tunnel)/,   // blocks sight lines (tap occlusion and seat view test)
  roof: /^(ROOF_V10|V10I_roof)/, facade: /^(FACADE_V10|FACADE_dark)/, urban: /^(URB_|V10U_)/, pitch: /^(V10I_pitch|V7_pitch)/,
  lamps: /^(V4_floodlight|LIGHT_V4|V10I_projector)/, scoreboard: /^V10SB_/, sign: /^SIGN_/,
};
/** Loads one GLB, or a list of parts: the first is the CRITICAL part (returned as soon as it is parsed); the rest are fetched afterwards with `model.loadMore(onPart)` and merged into the same root. */
export async function loadStadium(urlOrUrls, { groups = IACOVONE_GROUPS, onProgress } = {}) {
  await MeshoptDecoder.ready; const urls = [].concat(urlOrUrls);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const sets = Object.fromEntries(Object.keys(groups).map(k => [k, []])); const materials = new Map();
  const classify = root => { root.traverse(o => {
    if (!o.isMesh) return; o.castShadow = o.receiveShadow = false; o.matrixAutoUpdate = false; o.updateMatrix();
    for (const [k, re] of Object.entries(groups)) if (re.test(o.name)) sets[k].push(o);
    for (const m of [].concat(o.material)) if (m) materials.set(m.uuid, m); }); root.updateMatrixWorld(true); };
  const gltf = await loader.loadAsync(urls[0], e => onProgress?.(e.total ? e.loaded / e.total : 0));
  const root = gltf.scene; root.name = 'NX_MODEL'; classify(root);
  const model = { root, sets, get materials() { return [...materials.values()]; }, gltf, parts: urls.length,
    async loadMore(onPart) { for (const url of urls.slice(1)) { const g = await loader.loadAsync(url); g.scene.name = 'NX_PART'; classify(g.scene); root.add(g.scene); onPart?.(url, g.scene); } } };
  return model;
}
export function modelStats(root) { let tris = 0, meshes = 0; root.traverse(o => { if (o.isMesh) { meshes++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } }); return { meshes, tris: Math.round(tris) }; }
