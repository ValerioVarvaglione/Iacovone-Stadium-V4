import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/*
 Tree crowns: the export draws every crown as a 20-triangle icosahedron (a faceted ball). Here each crown becomes a cluster of
 lumpy blobs (≈1000 triangles, smooth-shaded, vertex-coloured light on top / dark underneath, with a per-tree Mediterranean hue:
 olive, holm oak, pine green). Placement and size come from the original crown, so the urban data is untouched.
*/
function hash(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
function valueNoise(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz), l = THREE.MathUtils.lerp;
  const c = (a, b, d) => hash(ix + a, iy + b, iz + d);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
const PALETTE = [[0.5, 0.68, 0.3], [0.38, 0.62, 0.3], [0.62, 0.7, 0.34], [0.33, 0.55, 0.32], [0.52, 0.64, 0.4]];   // sRGB: holm oak, pine, olive, laurel

function blob(radius, cx, cy, cz, seed, tint) {
  let g = new THREE.IcosahedronGeometry(radius, 2); g.deleteAttribute('uv'); g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-4);
  const p = g.attributes.position, colors = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = Math.hypot(x, y, z) || 1;
    const n = valueNoise(x * 1.9 / radius + seed, y * 1.9 / radius, z * 1.9 / radius) * 0.7 + valueNoise(x * 5 / radius, y * 5 / radius + seed, z * 5 / radius) * 0.3;
    const k = 1 + (n - 0.5) * 0.5;
    p.setXYZ(i, x * k + cx, y * k * 0.9 + cy, z * k + cz);
    const up = THREE.MathUtils.clamp((y / l) * 0.5 + 0.5, 0, 1), shade = 0.55 + up * 0.55 + (n - 0.5) * 0.35;
    c.setRGB(tint[0] * shade, tint[1] * shade, tint[2] * shade, THREE.SRGBColorSpace); colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

/** World-space crown geometry replacing the crown mesh `object` (uses its bounding sphere for position and size). */
export function crownFor(object) {
  object.geometry.computeBoundingSphere();
  const centre = object.geometry.boundingSphere.center.clone().applyMatrix4(object.matrixWorld);
  const scale = new THREE.Vector3().setFromMatrixScale(object.matrixWorld).x, R = object.geometry.boundingSphere.radius * scale;
  const seed = hash(centre.x, centre.y, centre.z), tint = PALETTE[Math.floor(seed * PALETTE.length) % PALETTE.length];
  const parts = [blob(R * 0.8, centre.x, centre.y, centre.z, seed * 9, tint)];
  for (let i = 0; i < 4; i++) {
    const a = seed * 6.283 + i * 1.57 + hash(i, seed, 1) * 0.6, r = R * (0.38 + hash(i, seed, 2) * 0.16), h = (hash(i, seed, 3) - 0.35) * R * 0.45;
    parts.push(blob(R * (0.46 + hash(i, seed, 4) * 0.14), centre.x + Math.cos(a) * r, centre.y + h, centre.z + Math.sin(a) * r, seed * 9 + i, tint));
  }
  const merged = mergeGeometries(parts, false); parts.forEach(part => part.dispose());
  return merged;
}
export const isCrown = object => /^URB_(hero_)?tree_crown/.test(object.name);
