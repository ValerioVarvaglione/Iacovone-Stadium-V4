// NX-2 model fix: the 64 roof supports (V10I_truss_masts) stood 1-3.8 m IN FRONT of the last row of the upper ring. The real photos and videos show no column among the
// seats (docs/next-experience/NX_REFERENZE_COPERTURA.md). Each support is moved behind the last seat it covers, slimmed where the cladding leaves less room, and tied back
// to its old head (the roof truss) with a horizontal member above head height. Only that mesh changes. public/nx2 is not in git: after regenerating it
// (glb-split-experiment.mjs work/nx2/nx2-web.glb public/nx2) run this again.
// Usage: node scripts/next/move-masts.mjs            (rewrites public/nx2/nx-truss.glb; refuses a file already fixed)
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'; import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import * as THREE from 'three'; import { createSeatLayout } from '../../src/seat-layout.js';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const CLEAR_SEAT = 0.36;   // a seat shell ends ~0.33 m behind its centre
const CLEAR_SKIN = 0.03, MAX_DEPTH = 1.0, MIN_DEPTH = 0.06, BASE_Y = 17;

const worldPoints = node => { const m = new THREE.Matrix4().fromArray(node.getWorldMatrix()), out = [];
  for (const prim of node.getMesh().listPrimitives()) { const p = prim.getAttribute('POSITION'), e = [], idx = prim.getIndices(), n = idx ? idx.getCount() : p.getCount();
    for (let k = 0; k < n; k++) { p.getElement(idx ? idx.getScalar(k) : k, e); out.push(new THREE.Vector3(e[0], e[1], e[2]).applyMatrix4(m)); } }
  return out; };
const findNode = (doc, name) => { const n = doc.getRoot().listNodes().find(n => n.getName() === name && n.getMesh()); if (!n) throw new Error(`node ${name} not found`); return n; };

const file = 'public/nx2/nx-truss.glb';
const doc = await io.read(file), core = await io.read('public/nx2/nx-core.glb');
const mastNode = findNode(doc, 'V10I_truss_masts'), mesh = mastNode.getMesh();
if (mesh.getExtras().nx2MastsMoved) throw new Error('supports already moved: restore the original nx-truss.glb first');
if (mastNode.listChildren().length || mesh.listPrimitives().length !== 1) throw new Error('unexpected mast node structure');

const skinGeometry = new THREE.BufferGeometry().setFromPoints(worldPoints(findNode(core, 'FACADE_V10_skin')));
const skin = new THREE.Mesh(skinGeometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); skin.updateMatrixWorld();
const ray = new THREE.Raycaster();

const clusters = [];
for (const v of worldPoints(mastNode)) { let c = clusters.find(c => Math.hypot(c.x / c.n - v.x, c.z / c.n - v.z) < 2); if (!c) clusters.push(c = { x: 0, z: 0, n: 0, top: -1e9 }); c.x += v.x; c.z += v.z; c.n++; c.top = Math.max(c.top, v.y); }
if (clusters.length !== 64) throw new Error(`expected 64 supports, found ${clusters.length}`);

// outward normal of the loop the supports were sampled on (stage20_interior_v10.py, a = 92.9)
const A = 92.9, B = A - 19 - (A - 58.5) / 12, R = 12 + (A - 58.5) * 0.278, clamp = (v, l) => Math.max(-l, Math.min(l, v));
const seats = createSeatLayout().filter(s => s.tier === 'U');

const positions = [], normals = [], report = [];
function box(centre, u, depth, width, y0, y1) {                 // axis: u (radial), t (tangent), y
  const ux = new THREE.Vector3(u.x, 0, u.z), tz = new THREE.Vector3(-u.z, 0, u.x), up = new THREE.Vector3(0, 1, 0);
  const half = [depth / 2, (y1 - y0) / 2, width / 2], axes = [ux, up, tz], c = new THREE.Vector3(centre.x, (y0 + y1) / 2, centre.z);
  for (let a = 0; a < 3; a++) for (const sign of [-1, 1]) {
    const b = (a + 1) % 3, d = (a + 2) % 3, n = axes[a].clone().multiplyScalar(sign);
    const corner = (i, j) => c.clone().addScaledVector(n, half[a]).addScaledVector(axes[b], i * half[b]).addScaledVector(axes[d], j * half[d]);
    const q = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
    if (new THREE.Vector3().subVectors(q[1], q[0]).cross(new THREE.Vector3().subVectors(q[2], q[0])).dot(n) < 0) q.reverse();   // wind outwards
    for (const k of [0, 1, 2, 0, 2, 3]) { positions.push(q[k].x, q[k].y, q[k].z); normals.push(n.x, n.y, n.z); }
  }
}
for (const c of clusters) {
  const x = c.x / c.n, z = c.z / c.n;
  let ux = x - clamp(x, A - R), uz = z - clamp(z, B - R); const l = Math.hypot(ux, uz); ux /= l; uz /= l;
  let placed = null;
  for (const width of [0.9, 0.6, 0.45]) {                        // narrower only if the curved cladding leaves no room for the wider section
    let seat = -1e9; for (const s of seats) { const dx = s.x - x, dz = s.z - z, along = dx * ux + dz * uz, lat = Math.abs(dz * ux - dx * uz); if (lat < width / 2 + 0.3 && Math.abs(along) < 20) seat = Math.max(seat, along); }
    let wall = 1e9; for (const y of [BASE_Y + 0.1, 18, 19, 20, c.top]) for (const lat of [-width / 2, 0, width / 2]) {
      ray.set(new THREE.Vector3(x - ux * 4 - uz * lat, y, z - uz * 4 + ux * lat), new THREE.Vector3(ux, 0, uz)); ray.far = 20;
      const hit = ray.intersectObject(skin, false); if (hit.length) wall = Math.min(wall, hit[0].distance - 4); }
    if (seat === -1e9 || wall === 1e9) throw new Error(`no seat or cladding found at ${x.toFixed(2)}, ${z.toFixed(2)}`);
    const inner = seat + CLEAR_SEAT, outer = wall - CLEAR_SKIN, depth = Math.min(MAX_DEPTH, outer - inner);
    if (depth >= MIN_DEPTH) { placed = { depth, width, at: Math.min(outer - depth / 2, inner + 0.15 + depth / 2), seat, wall }; break; }
  }
  if (!placed) throw new Error(`no room behind the last row at ${x.toFixed(2)}, ${z.toFixed(2)}`);
  const { depth, width, at, seat, wall } = placed, u = { x: ux, z: uz };
  box({ x: x + ux * at, z: z + uz * at }, u, depth, width, BASE_Y, c.top);                     // support, behind the last row
  box({ x: x + ux * at / 2, z: z + uz * at / 2 }, u, at, 0.45, c.top - 0.4, c.top);            // tie back to the truss, above head height
  report.push({ x: +x.toFixed(2), z: +z.toFixed(2), moved: +at.toFixed(2), depth: +depth.toFixed(2), width, seatClear: +(at - depth / 2 - seat).toFixed(2), skinClear: +(wall - at - depth / 2).toFixed(2) });
}

const buffer = doc.getRoot().listBuffers()[0], prim = mesh.listPrimitives()[0];
const old = [prim.getIndices(), ...prim.listAttributes()].filter(Boolean);
prim.setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(positions)).setBuffer(buffer));
prim.setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(normals)).setBuffer(buffer));
prim.setIndices(null);
for (const a of old) if (a.listParents().every(p => p.propertyType === 'Root')) a.dispose();
mesh.setExtras({ ...mesh.getExtras(), nx2MastsMoved: true });
// the old node transform was the quantization decoding transform: the new vertices are already in world space
const parent = mastNode.getParentNode?.(); if (parent) throw new Error('mast node has a parent transform');
mastNode.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
// same compression as the split step (meshopt level 'high' = filtered), otherwise the untouched meshes come out ~100 KB heavier
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(file, doc);

const span = k => { const v = report.map(r => r[k]); return [Math.min(...v), Math.max(...v)]; };
console.log(JSON.stringify({ supports: report.length, triangles: positions.length / 9, moved: span('moved'), depth: span('depth'), width: span('width'), seatClear: span('seatClear'), skinClear: span('skinClear') }));
