import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TIERS, roundedContour, treadY } from './seat-layout.js';

/*
 Stepped concrete terraces for the seating bowl, built from the same editable tier parameters as seat-layout.js:
 treads at treadY(row), risers between rows, lighter aisle steps with handrails, baked vertex AO.
 They replace the flat painted row slabs of the GLB whenever seats are drawn (the slabs stay for the far exterior view,
 where they give the stands their red/blue colour field). Seat ids and positions are not touched.
*/
const AISLE_HALF = 0.68;
const AISLES = { x: [-40, -20, 0, 20, 40], z: [-15, 0, 15] };   // along the long (x) edges / along the short (z) edges

function ring(tier, boundary) {
  const length = tier.length + 2 * boundary * tier.step, width = tier.width + 2 * boundary * tier.step;
  return roundedContour(length, width, tier.radius + (boundary - 0.5) * 0.13);
}

/** Splits an edge at the aisle boundaries; returns sorted coordinates along the edge's own parameter. */
function cutsFor(a, b, axis) {
  const lo = Math.min(a[axis], b[axis]), hi = Math.max(a[axis], b[axis]);
  const cuts = [lo, hi];
  for (const centre of AISLES[axis === 0 ? 'x' : 'z']) for (const edge of [centre - AISLE_HALF, centre + AISLE_HALF]) if (edge > lo + 1e-3 && edge < hi - 1e-3) cuts.push(edge);
  return cuts.sort((p, q) => p - q);
}
const isAisle = (mid, axis) => AISLES[axis === 0 ? 'x' : 'z'].some(centre => Math.abs(mid - centre) < AISLE_HALF + 1e-3);

function concreteTexture() {
  let seed = 11; const rand = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const size = 256, canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const g = canvas.getContext('2d'); g.fillStyle = '#b9b7b0'; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 5200; i++) { const v = 150 + rand() * 80 | 0; g.fillStyle = `rgba(${v},${v - 2},${v - 6},${0.12 + rand() * 0.25})`; g.fillRect(rand() * size, rand() * size, 1 + rand() * 2.4, 1 + rand() * 2.4); }
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(90,86,80,${0.03 + rand() * 0.05})`; g.fillRect(rand() * size, rand() * size, 2 + rand() * 30, 1 + rand() * 24); }   // stains
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
  return texture;
}

export function buildTier(tier) {
  const positions = [], colors = [], uvs = [], indices = [];
  const concrete = new THREE.Color(0.74, 0.73, 0.7), aisle = new THREE.Color(0.9, 0.88, 0.82);
  let u0 = 0;
  const quad = (p0, p1, p2, p3, c0, c1, c2, c3, uv) => {
    const base = positions.length / 3;
    for (const [p, c] of [[p0, c0], [p1, c1], [p2, c2], [p3, c3]]) { positions.push(...p); colors.push(c.r, c.g, c.b); }
    uvs.push(...uv); indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  };
  const shade = (color, f) => color.clone().multiplyScalar(f);
  for (let row = 0; row < tier.rows; row++) {
    const inner = ring(tier, row), outer = ring(tier, row + 1);
    const y = treadY(tier, row), yPrev = row ? treadY(tier, row - 1) : y - tier.rise, yNext = treadY(tier, row + 1 < tier.rows ? row + 1 : row) + (row + 1 < tier.rows ? 0 : tier.rise);
    u0 = 0;
    for (let i = 0; i < inner.length; i++) {
      const ia = inner[i], ib = inner[(i + 1) % inner.length], oa = outer[i], ob = outer[(i + 1) % outer.length];
      const dx = Math.abs(ib[0] - ia[0]), dz = Math.abs(ib[1] - ia[1]), axis = dx > dz ? 0 : 1, long = Math.max(dx, dz) > 3;
      let cuts = long ? cutsFor(ia, ib, axis) : [0, 1];
      if (long && ib[axis] < ia[axis]) cuts = cuts.reverse();       // walk the edge in its own direction so every quad winds the same way
      // fractions along the edge for the inner / outer rings (the aisle coordinate is the same on both)
      const frac = (a, b, v) => (long ? (v - a[axis]) / (b[axis] - a[axis]) : v);
      for (let k = 0; k < cuts.length - 1; k++) {
        const c0 = cuts[k], c1 = cuts[k + 1], mid = (c0 + c1) / 2, aisleCell = long && isAisle(mid, axis);
        const ti0 = frac(ia, ib, c0), ti1 = frac(ia, ib, c1), to0 = frac(oa, ob, c0), to1 = frac(oa, ob, c1);
        const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        const I0 = lerp2(ia, ib, ti0), I1 = lerp2(ia, ib, ti1), O0 = lerp2(oa, ob, to0), O1 = lerp2(oa, ob, to1);
        const base = aisleCell ? aisle : concrete, len = Math.hypot(I1[0] - I0[0], I1[1] - I0[1]);
        const u1 = u0 + len / 3;
        // tread (normal up); darker where it meets the riser of the next row, lighter on the front lip
        quad([I0[0], y, I0[1]], [O0[0], y, O0[1]], [O1[0], y, O1[1]], [I1[0], y, I1[1]],
          shade(base, 0.96), shade(base, 0.74), shade(base, 0.74), shade(base, 0.96), [u0, 0, u0, tier.step / 3, u1, tier.step / 3, u1, 0]);
        // riser at the outer edge: from this tread up to the next row's tread (outward-facing for the seat behind, i.e. facing the pitch)
        const yTop = row + 1 < tier.rows ? treadY(tier, row + 1) : y + tier.rise;
        quad([O0[0], y, O0[1]], [O0[0], yTop, O0[1]], [O1[0], yTop, O1[1]], [O1[0], y, O1[1]],
          shade(base, 0.7), shade(base, 0.98), shade(base, 0.98), shade(base, 0.7), [u0, 0, u0, tier.rise / 3, u1, tier.rise / 3, u1, 0]);
        u0 = u1;
      }
    }
    void yPrev; void yNext;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Aisle handrails: a continuous rail along the slope with a post every few rows. */
export function buildRails() {
  const parts = [], rail = 0.95;
  const bar = (a, b, thickness) => {
    const direction = new THREE.Vector3().subVectors(b, a), length = direction.length();
    const geometry = new THREE.BoxGeometry(thickness, thickness, length);
    const m = new THREE.Matrix4().lookAt(a, b, new THREE.Vector3(0, 1, 0));
    geometry.applyMatrix4(m.setPosition(a.clone().add(b).multiplyScalar(0.5)));
    return geometry;
  };
  const post = (x, y, z, h) => new THREE.BoxGeometry(0.045, h, 0.045).translate(x, y + h / 2, z);
  for (const tier of TIERS) {
    const first = tier.width / 2 + tier.step * 0.5, last = tier.width / 2 + (tier.rows - 0.5) * tier.step;   // along z for x-aisles
    const firstX = tier.length / 2 + tier.step * 0.5, lastX = tier.length / 2 + (tier.rows - 0.5) * tier.step;
    const y0 = treadY(tier, 0), y1 = treadY(tier, tier.rows - 1);
    const lines = [];
    for (const x of AISLES.x) for (const s of [-1, 1]) lines.push([[x, s * first], [x, s * last]]);
    for (const z of AISLES.z) for (const s of [-1, 1]) lines.push([[s * firstX, z], [s * lastX, z]]);
    for (const [[ax, az], [bx, bz]] of lines) {
      parts.push(bar(new THREE.Vector3(ax, y0 + rail, az), new THREE.Vector3(bx, y1 + rail, bz), 0.045));
      for (let r = 0; r < tier.rows; r += 3) {
        const t = r / (tier.rows - 1);
        parts.push(post(ax + (bx - ax) * t, y0 + (y1 - y0) * t, az + (bz - az) * t, rail));
      }
    }
  }
  const merged = mergeGeometries(parts.map(p => (p.index ? p.toNonIndexed() : p)).map(p => { p.deleteAttribute('uv'); return p; }), false);
  parts.forEach(p => p.dispose());
  return merged;
}

export function createTerraces(scene) {
  const texture = concreteTexture();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, map: texture, bumpMap: texture, bumpScale: 1.4, roughness: 0.9, metalness: 0 });
  const group = new THREE.Group(); group.name = 'TERRACES'; group.visible = false;
  for (const tier of TIERS) {
    const mesh = new THREE.Mesh(buildTier(tier), material);
    mesh.name = `TERRACE_${tier.code}`; mesh.receiveShadow = true; mesh.castShadow = false; group.add(mesh);
  }
  const rails = new THREE.Mesh(buildRails(), new THREE.MeshStandardMaterial({ color: 0x8b9199, roughness: 0.42, metalness: 0.75 }));
  rails.name = 'TERRACE_aisle_rails'; rails.castShadow = true; rails.receiveShadow = true; group.add(rails);
  scene.add(group);
  return { group, material, setVisible(visible) { group.visible = visible; }, triangles: () => group.children.reduce((n, m) => n + m.geometry.index.count / 3, 0) };
}
