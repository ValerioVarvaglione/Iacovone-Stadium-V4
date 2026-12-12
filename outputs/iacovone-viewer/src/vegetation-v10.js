import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import SITES from './vegetation-v10-sites.json';

/*
 V10 R2: first CONTEXTUAL vegetation sample (?env=v10, dev server / LAN preview only). It does not add a single tree that the evidence does not support: the sites come from
 stages/stage21_env_sample_v10.py (positions ESTIMATED around the pilot block of the sample window; species OBSERVED in photos 1, 3, 4, 5, 7: dark pine clumps between block and stadium,
 cypress columns, round shrubs at the wall, grey-green dry scrub and straw tufts on the arid field)
 No street trees: the pavement of OSM 477069378 lies 2.5-2.9 m from the pilot block (no verge) and no photo shows trees on the forecourt side, so none were invented..
 Palms are NOT placed: they are observed (p1 far left, p5 behind the stadium) but not near the sample block.
 Technique: every species is ONE InstancedMesh per LOD level; leaves are alpha-tested crossed cards over a low-poly volume (single material = procedural greyscale atlas, hue from vertex colour x instance tint).
 LOD (hysteresis +-8 %): pine L0 mesh (trunk + lobes + cards) < 230 m -> L1 impostor (two vertical + one horizontal quad, textures rendered once from L0) < 520 m -> L2 nothing. Shrubs / tufts / cypress fall away earlier.
 No wind, no animation: the scene is still rendered on demand. No shadow casting (the shadow pass would double the draw calls); contact darkening is baked into the ground vertex colours of the sample.
 Colours: ESTIMATED by eye from the photos (never from the drone video's grading).
*/
const TILE = 128, ATLAS = 512;
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz, l = THREE.MathUtils.lerp;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz), c = (a, b, d) => hash(ix + a, iy + b, iz + d);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
function rng(seed) { let a = (seed | 0) + 0x6D2B79F5; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const tmpC = new THREE.Color();
const lin = (r, g, b, k = 1) => { tmpC.setRGB(Math.min(1, r * k), Math.min(1, g * k), Math.min(1, b * k), THREE.SRGBColorSpace); return [tmpC.r, tmpC.g, tmpC.b]; };

/* ───────── procedural greyscale atlas (RGB = luminance of the detail, A = leaf mask; hue comes from vertex colour x instance tint) ───────── */
const TILES = { solid: 0, pine: 1, cypress: 2, leaf: 3, tuftA: 4, tuftB: 5 };
function tileRect(name) { const i = TILES[name], cx = i % 4, cy = Math.floor(i / 4); return { u0: cx / 4, u1: (cx + 1) / 4, v0: 1 - (cy + 1) / 4, v1: 1 - cy / 4 }; }
function paintAtlas() {
  const cv = document.createElement('canvas'); cv.width = cv.height = ATLAS; const g = cv.getContext('2d', { willReadFrequently: true });
  const r = rng(4242), grey = l => { const v = Math.round(255 * l); return `rgb(${v},${v},${v})`; };
  const tile = (name, fn) => { const i = TILES[name], x0 = (i % 4) * TILE, y0 = Math.floor(i / 4) * TILE; g.save(); g.beginPath(); g.rect(x0, y0, TILE, TILE); g.clip(); g.translate(x0, y0); fn(); g.restore(); };
  g.clearRect(0, 0, ATLAS, ATLAS); g.lineCap = 'round';
  tile('solid', () => { g.fillStyle = '#fff'; g.fillRect(0, 0, TILE, TILE); });
  tile('pine', () => {                       // a needle spray: twig + dense short needles (dark near the twig, lighter at the tips)
    const ax = 0.35 * (r() - 0.5), bx = 64, by = 122;
    g.strokeStyle = grey(0.35); g.lineWidth = 2.2; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + ax * 100, 8); g.stroke();
    for (let k = 0; k < 340; k++) {
      const t = 0.08 + 0.92 * Math.pow(r(), 0.8), px = bx + ax * 100 * t + (r() - 0.5) * 6, py = by - (by - 8) * t, side = r() < 0.5 ? -1 : 1, ang = -Math.PI / 2 + side * (0.35 + r() * 1.0), len = (10 + r() * 22) * (1.05 - 0.5 * t) * (0.6 + 0.4 * Math.min(1, t * 4));
      g.strokeStyle = grey(0.42 + 0.58 * Math.pow(r(), 0.7) * (0.55 + 0.45 * t)); g.lineWidth = 1.2 + r() * 1.5; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len); g.stroke();
    }
  });
  tile('cypress', () => {                    // tight overlapping scale-sprays, vertical
    for (let k = 0; k < 420; k++) { const x = 8 + r() * 112, y = 6 + r() * 116, a = -Math.PI / 2 + (r() - 0.5) * 0.9; g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2); g.fillStyle = grey(0.4 + 0.6 * Math.pow(r(), 0.8)); g.beginPath(); g.ellipse(0, 0, 3 + r() * 3.5, 7 + r() * 9, 0, 0, 6.3); g.fill(); g.restore(); }
  });
  tile('leaf', () => {                       // broadleaf / shrub cluster: ovate leaves around short stems
    for (let k = 0; k < 260; k++) { const x = 10 + r() * 108, y = 10 + r() * 108, a = r() * 6.3; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = grey(0.38 + 0.62 * Math.pow(r(), 0.75)); g.beginPath(); g.ellipse(0, 0, 2.6 + r() * 2.6, 5.5 + r() * 5, 0, 0, 6.3); g.fill(); g.restore(); }
  });
  const blades = (n, hmin, hmax, wide) => { for (let k = 0; k < n; k++) {
    const x = 64 + (r() - 0.5) * wide, h = hmin + r() * (hmax - hmin), bend = (r() - 0.5) * 55; g.strokeStyle = grey(0.5 + 0.5 * Math.pow(r(), 0.8)); g.lineWidth = 1.2 + r() * 1.6;
    g.beginPath(); g.moveTo(x, 126); g.quadraticCurveTo(x + bend * 0.25, 126 - h * 0.55, x + bend, 126 - h); g.stroke(); } };
  tile('tuftA', () => blades(70, 38, 104, 42));
  tile('tuftB', () => { blades(26, 70, 120, 60); for (let k = 0; k < 8; k++) { g.fillStyle = grey(0.9); g.beginPath(); g.ellipse(64 + (r() - 0.5) * 50, 20 + r() * 30, 1.6, 6, 0, 0, 6.3); g.fill(); } });
  const img = g.getImageData(0, 0, ATLAS, ATLAS), src = img.data, out = new Uint8Array(ATLAS * ATLAS * 4);
  for (let y = 0; y < ATLAS; y++) for (let x = 0; x < ATLAS; x++) {
    const s = (y * ATLAS + x) * 4, d = ((ATLAS - 1 - y) * ATLAS + x) * 4, a = src[s + 3], un = a > 0 ? Math.min(255, Math.round(src[s] * 255 / a)) : 150;     // un-premultiply; transparent texels keep a mid grey (no dark mip fringe)
    out[d] = out[d + 1] = out[d + 2] = a > 24 ? un : 150; out[d + 3] = a;
  }
  const texture = new THREE.DataTexture(out, ATLAS, ATLAS, THREE.RGBAFormat); texture.colorSpace = THREE.NoColorSpace;
  texture.generateMipmaps = true; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.magFilter = THREE.LinearFilter; texture.anisotropy = 4; texture.needsUpdate = true;
  return texture;
}

/* ───────── geometry builder ───────── */
class Builder {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  vert(x, y, z, nx, ny, nz, u, v, col) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(col[0], col[1], col[2]); return this.p.length / 3 - 1; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i);
    g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
const ICO = (() => { let g = new THREE.IcosahedronGeometry(1, 1); g.deleteAttribute('uv'); g.deleteAttribute('normal'); return mergeVertices(g, 1e-4); })();      // 80 triangles
function addLobe(B, cx, cy, cz, rx, ry, rz, seed, { dark = 0.4, lump = 0.22, tint, flatBottom = true } = {}) {
  const solid = tileRect('solid'), uc = (solid.u0 + solid.u1) / 2, vc = (solid.v0 + solid.v1) / 2, base = B.p.length / 3, pos = ICO.attributes.position;
  for (let k = 0; k < pos.count; k++) {
    let x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k); const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
    const nz = noise3(x * 1.8 + seed, y * 1.8, z * 1.8 + seed * 0.3) - 0.5, kk = 1 + lump * 2 * nz;
    let py = y * ry * kk; if (flatBottom && y < -0.25) py = (-0.25 + (y + 0.25) * 0.35) * ry * kk;
    const up = THREE.MathUtils.clamp(y * 0.5 + 0.5, 0, 1), sh = (dark + (1 - dark) * Math.pow(up, 0.85)) * (1 + 0.28 * (noise3(x * 5 + seed, y * 5, z * 5) - 0.5) * 2);
    const nx = x / rx, ny = y / ry, nzz = z / rz, nl = Math.hypot(nx, ny, nzz);
    B.vert(cx + x * rx * kk, cy + py, cz + z * rz * kk, nx / nl, ny / nl, nzz / nl, uc, vc, tint(THREE.MathUtils.clamp(sh, 0.05, 1.4), up));
  }
  const idx = ICO.index.array; for (let k = 0; k < idx.length; k += 3) B.i.push(base + idx[k], base + idx[k + 1], base + idx[k + 2]);
}
function addCard(B, cx, cy, cz, nx, ny, nz, size, roll, tile, col, aspect = 1) {
  const t = tileRect(tile), n = new THREE.Vector3(nx, ny, nz).normalize(), ref = Math.abs(n.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const t1 = new THREE.Vector3().crossVectors(ref, n).normalize(), t2 = new THREE.Vector3().crossVectors(n, t1);
  const c = Math.cos(roll), s = Math.sin(roll), a = t1.clone().multiplyScalar(c).addScaledVector(t2, s), b = t2.clone().multiplyScalar(c).addScaledVector(t1, -s);
  const hw = size * 0.5, hh = size * 0.5 * aspect, base = B.p.length / 3;
  for (const [sx, sy, u, v] of [[-1, -1, t.u0, t.v0], [1, -1, t.u1, t.v0], [1, 1, t.u1, t.v1], [-1, 1, t.u0, t.v1]])
    B.vert(cx + a.x * hw * sx + b.x * hh * sy, cy + a.y * hw * sx + b.y * hh * sy, cz + a.z * hw * sx + b.z * hh * sy, n.x, n.y, n.z, u, v, col);
  B.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
}
function addTrunk(B, x, z, h, r0, r1, bend, seed, col) {
  const solid = tileRect('solid'), uc = (solid.u0 + solid.u1) / 2, vc = (solid.v0 + solid.v1) / 2, sides = 7, rings = 4, ang = seed * 5.1;
  for (let k = 0; k < rings; k++) {
    const t = k / (rings - 1), cx = x + bend * t * t * Math.cos(ang), cz = z + bend * t * t * Math.sin(ang), r = THREE.MathUtils.lerp(r0, r1, t);
    for (let a = 0; a < sides; a++) { const q = a / sides * Math.PI * 2, sh = 0.7 + 0.35 * t + 0.1 * hash(a, k, seed); B.vert(cx + Math.cos(q) * r, t * h, cz + Math.sin(q) * r, Math.cos(q) * 0.35, 0.94, Math.sin(q) * 0.35, uc, vc, [col[0] * sh, col[1] * sh, col[2] * sh]); }
  }
  for (let k = 0; k < rings - 1; k++) for (let a = 0; a < sides; a++) { const b = k * sides, a1 = (a + 1) % sides; B.i.push(b + a, b + a1, b + sides + a1, b + a, b + sides + a1, b + sides + a); }
  return [x + bend * Math.cos(ang), z + bend * Math.sin(ang)];
}
function cardsOnLobes(B, lobes, count, seed, { tile, size, tintFn, aspect = 1, upBias = 0.25, sizeJitter = 0.35 }) {
  const r = rng(seed), total = lobes.reduce((s, l) => s + l.rx * l.rz + l.ry * l.rx, 0);
  for (let k = 0; k < count; k++) {
    let pick = r() * total, lobe = lobes[0]; for (const l of lobes) { pick -= l.rx * l.rz + l.ry * l.rx; if (pick <= 0) { lobe = l; break; } }
    let x = r() * 2 - 1, y = (r() * 2 - 1) + upBias, z = r() * 2 - 1; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    if (y < -0.35) y = -0.35 + (y + 0.35) * 0.3;
    const shell = 0.98 + 0.14 * r(), px = lobe.x + x * lobe.rx * shell, py = lobe.y + y * lobe.ry * shell, pz = lobe.z + z * lobe.rz * shell;
    const up = THREE.MathUtils.clamp(y * 0.5 + 0.5, 0, 1), sh = 0.55 + 0.6 * Math.pow(up, 0.8) + (r() - 0.5) * 0.25;
    addCard(B, px, py, pz, x / lobe.rx + 0.0, y / lobe.ry + 0.25, z / lobe.rz, size * (1 - sizeJitter * 0.5 + sizeJitter * r()), r() * 6.283, tile, tintFn(sh, up), aspect);
  }
}

/* ───────── species (reference size, instance scale = real size / reference size) ───────── */
const PINE_REF = { h: 10, r: 4 }, CYP_REF = { h: 10, r: 1.1 }, SHR_REF = { h: 1, r: 1 };
function buildPine() {
  const B = new Builder(), r = rng(9001), { h: H, r: R } = PINE_REF, lobes = [];
  const top = addTrunk(B, 0, 0, H * 0.58, 0.34, 0.17, 0.45, 3, lin(0.17, 0.12, 0.09));
  const tint = (sh, up) => lin(0.07 + 0.07 * up, 0.12 + 0.09 * up, 0.05 + 0.03 * up, sh);      // inner volume: dark, the cards carry the light
  const L = (x, y, z, rx, ry, rz) => { lobes.push({ x, y, z, rx, ry, rz }); addLobe(B, x, y, z, rx * 0.84, ry * 0.84, rz * 0.84, lobes.length * 3.7, { dark: 0.28, lump: 0.2, tint }); };
  L(top[0], 0.62 * H, top[1], 0.84 * R, 0.25 * H, 0.84 * R);
  for (let k = 0; k < 6; k++) { const a = k * 1.047 + r() * 0.5, d = R * (0.5 + 0.2 * r()); L(top[0] + Math.cos(a) * d, H * (0.56 + 0.08 * r()), top[1] + Math.sin(a) * d, R * (0.38 + 0.1 * r()), H * (0.17 + 0.05 * r()), R * (0.38 + 0.1 * r())); }
  L(top[0], 0.78 * H, top[1], 0.5 * R, 0.15 * H, 0.5 * R);
  cardsOnLobes(B, lobes, 340, 17, { tile: 'pine', size: 1.5, sizeJitter: 0.5, aspect: 1, tintFn: (sh, up) => lin(0.17 + 0.15 * up, 0.25 + 0.17 * up, 0.12 + 0.06 * up, sh * 0.98), upBias: 0.3 });
  return B.build();
}
function buildCypress() {
  const B = new Builder(), r = rng(9002), { h: H, r: R } = CYP_REF, lobes = [];
  const tint = (sh, up) => lin(0.07 + 0.07 * up, 0.15 + 0.10 * up, 0.07 + 0.04 * up, sh * 1.15);
  for (const [y, rx, ry] of [[0.16, 0.95, 0.18], [0.34, 1.0, 0.2], [0.52, 0.95, 0.2], [0.69, 0.78, 0.19], [0.84, 0.52, 0.15], [0.95, 0.26, 0.09]]) { const j = r() * 0.12 - 0.06; lobes.push({ x: j, y: y * H, z: -j, rx: rx * R, ry: ry * H, rz: rx * R }); addLobe(B, j, y * H, -j, rx * R * 0.88, ry * H * 0.88, rx * R * 0.88, y * 11, { dark: 0.35, lump: 0.1, tint, flatBottom: false }); }
  cardsOnLobes(B, lobes, 110, 23, { tile: 'cypress', size: 0.62, tintFn: (sh, up) => lin(0.09 + 0.08 * up, 0.17 + 0.11 * up, 0.08 + 0.04 * up, sh * 1.15), upBias: 0.1, sizeJitter: 0.3 });
  return B.build();
}
function buildShrub() {
  const B = new Builder(), r = rng(9003), lobes = [];
  const tint = (sh, up) => lin(0.22 + 0.10 * up, 0.30 + 0.12 * up, 0.14 + 0.05 * up, sh * 1.05);
  for (let k = 0; k < 4; k++) { const a = k * 1.57 + r(), d = k ? 0.33 : 0, rr = k ? 0.5 : 0.62; lobes.push({ x: Math.cos(a) * d, y: 0.48 + (k ? 0 : 0.1), z: Math.sin(a) * d, rx: rr, ry: rr * 0.78, rz: rr }); const l = lobes[k]; addLobe(B, l.x, l.y, l.z, l.rx * 0.86, l.ry * 0.86, l.rz * 0.86, 40 + k, { dark: 0.4, lump: 0.25, tint }); }
  cardsOnLobes(B, lobes, 40, 29, { tile: 'leaf', size: 0.5, tintFn: (sh, up) => lin(0.26 + 0.12 * up, 0.35 + 0.14 * up, 0.15 + 0.05 * up, sh * 1.1), sizeJitter: 0.4 });
  return B.build();
}
function buildTuft() {
  const B = new Builder();
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI / 3, c = Math.cos(a), s = Math.sin(a), t = tileRect(k === 2 ? 'tuftB' : 'tuftA'), w = 0.55, h = 0.9, base = B.p.length / 3;
    const bot = lin(0.40, 0.34, 0.19), top = lin(0.78, 0.67, 0.40);
    B.vert(-c * w, 0, -s * w, 0, 1, 0, t.u0, t.v0, bot); B.vert(c * w, 0, s * w, 0, 1, 0, t.u1, t.v0, bot); B.vert(c * w, h, s * w, 0, 1, 0, t.u1, t.v1, top); B.vert(-c * w, h, -s * w, 0, 1, 0, t.u0, t.v1, top);
    B.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return B.build();
}
/** impostor: 2 crossed vertical quads (side capture) + 1 horizontal quad (top capture); normals up so the scene light sets the tone */
function buildImpostor(R, H) {
  const B = new Builder(), w = R * 1.12, up = [0, 1, 0], white = [1, 1, 1];
  for (let k = 0; k < 2; k++) { const a = k * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), base = B.p.length / 3;
    B.vert(-c * w, 0, -s * w, ...up, 0, 0, white); B.vert(c * w, 0, s * w, ...up, 1, 0, white); B.vert(c * w, H, s * w, ...up, 1, 1, white); B.vert(-c * w, H, -s * w, ...up, 0, 1, white); B.i.push(base, base + 1, base + 2, base, base + 2, base + 3); }
  return B;
}
function topQuad(R, y) { const w = R * 1.12, B = new Builder(), base = 0; B.vert(-w, y, w, 0, 1, 0, 0, 0, [1, 1, 1]); B.vert(w, y, w, 0, 1, 0, 1, 0, [1, 1, 1]); B.vert(w, y, -w, 0, 1, 0, 1, 1, [1, 1, 1]); B.vert(-w, y, -w, 0, 1, 0, 0, 1, [1, 1, 1]); B.i.push(base, base + 1, base + 2, base, base + 2, base + 3); return B; }

/** render the L0 pine once, flat albedo (vertex colours x atlas, no light), into side + top textures with alpha */
function captureImpostor(renderer, geometry, atlas, R, H) {
  const mat = new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide }), mesh = new THREE.Mesh(geometry, mat), scn = new THREE.Scene(); scn.add(mesh);
  const w = R * 1.12, prevRT = renderer.getRenderTarget(), prevClear = renderer.getClearColor(new THREE.Color()), prevAlpha = renderer.getClearAlpha(), prevShadow = renderer.shadowMap.needsUpdate, prevAuto = renderer.autoClear;
  const grab = (camera, width, height) => {
    const rt = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.autoClear = true; renderer.clear(); renderer.render(scn, camera); return rt.texture;
  };
  const side = new THREE.OrthographicCamera(-w, w, H, 0, 0.1, 100); side.position.set(0, 0, 40); side.lookAt(0, 0, 0);
  const top = new THREE.OrthographicCamera(-w, w, w, -w, 0.1, 100); top.position.set(0, 40, 0); top.up.set(0, 0, -1); top.lookAt(0, 0, 0);
  const sideTex = grab(side, 384, Math.round(384 * H / (2 * w))), topTex = grab(top, 256, 256);
  renderer.setRenderTarget(prevRT); renderer.setClearColor(prevClear, prevAlpha); renderer.autoClear = prevAuto; renderer.shadowMap.needsUpdate = prevShadow; mat.dispose();
  return { sideTex, topTex };
}

/* ───────── instancing with LOD buckets ───────── */
const TINT_PINE = [[0.78, 0.95, 0.88], [1.0, 1.0, 0.78], [0.92, 1.0, 0.92], [1.4, 0.52, 0.42], [0.85, 0.92, 0.8]];       // 0 dark blue-green · 1 olive sunlit · 2 plain · 3 rust-brown crown (p1/p3) · 4 grey-green
function makeSpecies(name, geoms, material, instances, levels) {
  // levels: [{ geometry, material, max (m) }...], instance = { m: Matrix4 array (Float32Array 16), color: THREE.Color }
  const meshes = levels.map((lv, i) => { const m = new THREE.InstancedMesh(lv.geometry, lv.material, Math.max(1, instances.length)); m.name = `V10veg_${name}_L${i}`; m.count = 0; m.visible = false; m.castShadow = m.receiveShadow = false; m.frustumCulled = true; m.userData.noContext = true; return m; });
  return { name, instances, levels, meshes, bucket: new Int8Array(instances.length).fill(-2), centre: instances.length ? new THREE.Vector3(instances.reduce((s, q) => s + q.pos.x, 0) / instances.length, 0, instances.reduce((s, q) => s + q.pos.z, 0) / instances.length) : new THREE.Vector3() };
}
function updateSpecies(sp, camPos) {
  let changed = false; const lv = sp.levels, n = lv.length;
  for (let i = 0; i < sp.instances.length; i++) {
    const q = sp.instances[i], d = Math.hypot(camPos.x - q.pos.x, camPos.y - q.pos.y, camPos.z - q.pos.z) - q.radius * 0.5, cur = sp.bucket[i];
    let b = cur < -1 ? 0 : cur;
    while (b < n && d > lv[b].max * (1 + (cur === -2 ? 0 : 0.08))) b++;                      // beyond level b's range -> next level (n = nothing)
    while (b > 0 && d < lv[b - 1].max * 0.92) b--;
    if (b !== cur) { sp.bucket[i] = b; changed = true; }
  }
  if (!changed) return false;
  for (let li = 0; li < n; li++) {
    const mesh = sp.meshes[li]; let k = 0;
    for (let i = 0; i < sp.instances.length; i++) if (sp.bucket[i] === li) { const q = sp.instances[i]; mesh.setMatrixAt(k, q.matrix(li)); mesh.setColorAt(k, q.color); k++; }
    mesh.count = k; mesh.visible = k > 0; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (k > 0) { mesh.computeBoundingSphere(); }
  }
  return true;
}

/**
 * @param { scene, renderer } ctx — returns { group, update(camPos), report(), dispose() }. Hooks scene.onBeforeRender (chained) so scene-3d.js needs no edit.
 */
export function createVegetationV10({ scene, renderer }) {
  const atlas = paintAtlas(), group = new THREE.Group(); group.name = 'V10_VEGETATION_SAMPLE';
  // specularIntensity 0: no Fresnel sheen on trunks / lobe undersides (a grazing view tinted them tan)
  const matL0 = () => { const m = new THREE.MeshPhysicalMaterial({ map: atlas, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 1, metalness: 0, specularIntensity: 0 }); m.alphaToCoverage = true; return m; };
  const Y0 = -0.36, dummy = new THREE.Object3D(), species = [];
  const mk = (x, z, sx, sy, seed, rot) => { dummy.position.set(x, Y0, z); dummy.rotation.set(0, rot ?? hash(seed, 1, 2) * 6.283, 0); dummy.scale.set(sx, sy, sx); dummy.updateMatrix(); return new Float32Array(dummy.matrix.elements); };
  const mat4 = new THREE.Matrix4();
  const inst = (x, z, sx, sy, seed, color, radius, alt) => { const base = mk(x, z, sx, sy, seed), a = alt ? mk(x, z, alt.sx, alt.sy, seed) : base, ma = mat4.clone().fromArray(base), mb = mat4.clone().fromArray(a); return { pos: new THREE.Vector3(x, Y0 + radius * 0.5, z), radius, color, matrix: li => (li === 0 || !alt ? ma : mb) }; };

  /* PINE: L0 = volume + cards (one geometry, one draw call) · L1 = impostor (one draw call: 3 quads sharing a merged geometry would need 2 textures, so the 3 quads use a texture-array-free trick: side and top live in one canvas atlas below) */
  const pineGeo = buildPine(), cap = captureImpostor(renderer, pineGeo, atlas, PINE_REF.r, PINE_REF.h);
  const impSide = buildImpostor(PINE_REF.r, PINE_REF.h).build(), impTop = topQuad(PINE_REF.r, PINE_REF.h * 0.66).build();
  const impMat = (tex, gain) => { const m = new THREE.MeshPhysicalMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1, metalness: 0, specularIntensity: 0, color: new THREE.Color(gain, gain, gain) }); m.alphaToCoverage = true; return m; };
  const pines = SITES.pine.map(([x, z, h, r, seed, tint]) => { const c = new THREE.Color(); c.setRGB(...TINT_PINE[tint % TINT_PINE.length]); const k = 0.92 + 0.16 * hash(seed, 3, 4); c.multiplyScalar(k); return inst(x, z, (r / PINE_REF.r) * (0.94 + 0.12 * hash(seed, 5, 6)), h / PINE_REF.h, seed, c, h); });
  const pineSp = makeSpecies('pine', null, null, pines, [{ geometry: pineGeo, material: matL0(), max: 230 }, { geometry: impSide, material: impMat(cap.sideTex, 0.80), max: 520 }]);
  const pineTop = makeSpecies('pine_top', null, null, pines, [{ geometry: impTop, material: impMat(cap.topTex, 0.80), max: 520 }]);
  pineTop.bucket = pineSp.bucket;                                         // shares the pine LOD decision: only active while the pine is at L1
  species.push(pineSp);

  const cyp = SITES.cypress.map(([x, z, h, r, seed]) => inst(x, z, r / CYP_REF.r, h / CYP_REF.h, seed, new THREE.Color(0.9 + 0.2 * hash(seed, 1, 1), 1, 0.95), h));
  species.push(makeSpecies('cypress', null, null, cyp, [{ geometry: buildCypress(), material: matL0(), max: 420 }]));

  const shrubs = SITES.shrub.map(([x, z, scrub, r, seed]) => { const col = scrub ? new THREE.Color(1.45 + 0.3 * hash(seed, 2, 2), 1.12, 0.75).multiplyScalar(0.9 + 0.2 * hash(seed, 3, 3)) : new THREE.Color(0.85 + 0.25 * hash(seed, 2, 2), 1.0 + 0.1 * hash(seed, 4, 4), 0.85);
    return inst(x, z, r * (scrub ? 1.0 : 1.0), r * (scrub ? 0.62 : 0.95), seed, col, r * 1.6); });
  species.push(makeSpecies('shrub', null, null, shrubs, [{ geometry: buildShrub(), material: matL0(), max: 170 }]));

  const TUFT_TINT = [[1.0, 0.96, 0.78], [0.86, 0.95, 0.72], [1.0, 0.82, 0.58], [0.9, 0.9, 0.75]];
  const tufts = SITES.tuft.map(([x, z, s, seed]) => { const t = TUFT_TINT[seed % TUFT_TINT.length], c = new THREE.Color(t[0], t[1], t[2]).multiplyScalar(0.85 + 0.3 * hash(seed, 7, 7)); return inst(x, z, s * (1.2 + 0.5 * hash(seed, 8, 8)), s * (0.7 + 0.6 * hash(seed, 9, 9)), seed, c, 0.6); });
  const tuftMat = matL0(); tuftMat.alphaTest = 0.35;
  species.push(makeSpecies('tuft', null, null, tufts, [{ geometry: buildTuft(), material: tuftMat, max: 110 }]));

  for (const sp of [...species, pineTop]) for (const m of sp.meshes) group.add(m);
  scene.add(group);
  let last = new THREE.Vector3(1e9, 0, 0);
  function update(camPos) {
    if (camPos.distanceToSquared(last) < 0.25) return false; last.copy(camPos);
    let changed = false; for (const sp of species) changed = updateSpecies(sp, camPos) || changed;
    if (changed) {                                                        // top quad of the pine impostor: instances currently at L1
      let k = 0; const mesh = pineTop.meshes[0];
      for (let i = 0; i < pines.length; i++) if (pineSp.bucket[i] === 1) { mesh.setMatrixAt(k, pines[i].matrix(1)); mesh.setColorAt(k, pines[i].color); k++; }
      mesh.count = k; mesh.visible = k > 0; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; if (k) mesh.computeBoundingSphere();
    }
    return changed;
  }
  const previous = scene.onBeforeRender; scene.onBeforeRender = (r, s, cam, ...rest) => { previous?.call(scene, r, s, cam, ...rest); update(cam.position); };
  const report = () => ({ pines: pines.length, cypress: cyp.length, shrubs: shrubs.length, tufts: tufts.length, visible: Object.fromEntries([...species, pineTop].flatMap(sp => sp.meshes.map(m => [m.name, m.count]))),
    trianglesL0: { pine: pineGeo.index.count / 3, cypress: species[1].levels[0].geometry.index.count / 3, shrub: species[2].levels[0].geometry.index.count / 3, tuft: species[3].levels[0].geometry.index.count / 3 } });
  return { group, update, report, dispose() { scene.onBeforeRender = previous; scene.remove(group); atlas.dispose(); for (const sp of [...species, pineTop]) { sp.meshes.forEach(m => m.dispose()); sp.levels.forEach(l => { l.geometry.dispose(); l.material.dispose(); }); } cap.sideTex.dispose(); cap.topTex.dispose(); } };
}
