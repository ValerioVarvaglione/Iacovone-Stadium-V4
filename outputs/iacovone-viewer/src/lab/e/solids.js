// NX-3.4 · Every matt or painted surface of the stadium in ONE mesh and one material: the vertex says which surface it is (table below) and carries the light baked in Blender for day and for night.
// The order of the vertices is the order of the light files, so the same function runs in the page and in scripts/lab-e/export-bake.mjs.
import * as THREE from 'three';
/** colour (sRGB) · roughness · metalness · detail layer of ground-albedo (−1 none) · metres per repeat · strength of the detail · emissive group (1 floodlight lens, 2 warm fitting, 3 sign) */
export const SURFACES = {
  V6_concrete: [0xbab8b1, 0.9, 0, 1, 2.6, 0.75], V10I_wall_concrete: [0xd6d5cf, 0.8, 0, 1, 3.4, 0.5], LAB_recess: [0x55585b, 0.95, 0, 2, 3, 0.6], V10I_truss_steel: [0x666d73, 0.45, 0.35, -1, 1, 0], V10_steel_grey: [0x858d93, 0.5, 0.35, -1, 1, 0],
  D_soffit: [0x868b90, 0.7, 0.1, -1, 1, 0], LAB_rail: [0xb2b7bb, 0.38, 0.75, -1, 1, 0], D_tunnel_blue: [0x1c4aa8, 0.9, 0, -1, 1, 0], D_joint: [0x5d646a, 0.8, 0, -1, 1, 0], LAB_glass: [0x1b272f, 0.1, 0.0, -1, 1, 0], D_black_plastic: [0x191a1d, 0.45, 0, -1, 1, 0], D_red_pad: [0x9b1830, 0.55, 0, -1, 1, 0], V10I_projector_lens: [0xdfe6ee, 0.3, 0, -1, 1, 0, 1], D_site_concrete: [0xb7b2a6, 0.9, 0, 1, 3, 0.4], D_white_paint: [0xeceeef, 0.35, 0, -1, 1, 0],
  E_back_wall: [0xa3a4a0, 0.9, 0, 1, 3.4, 0.55], E_panel: [0x9aa2a6, 0.5, 0.25, -1, 1, 0], E_gate_steel: [0x6d767c, 0.42, 0.55, -1, 1, 0], E_door: [0x525c66, 0.45, 0.2, -1, 1, 0], E_booth_glass: [0x34454f, 0.1, 0, -1, 1, 0], E_fitting: [0xe8e2d4, 0.4, 0, -1, 1, 0, 2], E_sign: [0x1b3160, 0.4, 0, -1, 1, 0, 3], E_dark_metal: [0x2c3034, 0.5, 0.3, -1, 1, 0],
};
export const NAMES = Object.keys(SURFACES), LIVE = /^(ROOF_|FACADE_|V10SB_display|D_glass|D_bench_canopy)/;   // these have their own material
/** meshes that receive baked light, in file order */
export const solidMeshes = root => { const out = []; root.traverse(o => { if (o.isMesh && !LIVE.test(o.name)) out.push(o); }); return out; };
export function mergeSolids(list, day, night) {
  let nv = 0, ni = 0; for (const o of list) { nv += o.geometry.attributes.position.count; ni += o.geometry.index.count; } const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), U = new Float32Array(nv * 2), D = new Uint8Array(nv * 4), G = new Uint8Array(nv * 4), I = new Uint32Array(ni); let v = 0, k = 0;
  for (const o of list) { const g = o.geometry, n = g.attributes.position.count, id = NAMES.indexOf(o.material.name); if (id < 0) throw new Error(`superficie senza materiale: ${o.name} / ${o.material.name}`); P.set(g.attributes.position.array, v * 3); const q = g.attributes.normal.array, uv = g.attributes.uv?.array; for (let i = 0; i < n; i++) { N[(v + i) * 4] = q[i * 3] * 127; N[(v + i) * 4 + 1] = q[i * 3 + 1] * 127; N[(v + i) * 4 + 2] = q[i * 3 + 2] * 127; D[(v + i) * 4 + 3] = id; } if (uv) U.set(uv, v * 2);
    const J = g.index.array; for (let i = 0; i < J.length; i++) I[k + i] = J[i] + v; v += n; k += J.length; }
  if (day) for (let i = 0; i < nv; i++) { D[i * 4] = day[i * 3]; D[i * 4 + 1] = day[i * 3 + 1]; D[i * 4 + 2] = day[i * 3 + 2]; G[i * 4] = night[i * 3]; G[i * 4 + 1] = night[i * 3 + 1]; G[i * 4 + 2] = night[i * 3 + 2]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('aDay', new THREE.BufferAttribute(D, 4, true)); g.setAttribute('aNight', new THREE.BufferAttribute(G, 4, true)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
