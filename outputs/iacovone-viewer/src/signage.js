import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/*
 Exterior sign: real extruded letters (never a texture) drawn from original procedural glyphs, so no third-party font
 is needed. The shapes follow a wide geometric ExtraBold/Black sans (round O/C/D, flat-topped A, V and M that reach the
 baseline). Glyph space: cap height = 1, baseline y = 0, x from 0 to the advance width. Reading direction is +x and the
 letter front faces +z, so the text is never mirrored when seen from the +z side.
*/
const v = (x, y) => new THREE.Vector2(x, y);
const shapeOf = (points, holes = []) => {
  const shape = new THREE.Shape(points.map(p => v(p[0], p[1])));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(p => v(p[0], p[1]))));
  return shape;
};
const ellipse = (cx, cy, rx, ry, a0, a1, n = 48) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
const rad = d => d * Math.PI / 180;

/** Outline of a polyline stroke of constant width (butt ends, mitred joins). */
function stroke(path, width) {
  const half = width / 2, left = [], right = [], n = path.length;
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    left.push([path[i][0] - ty * half, path[i][1] + tx * half]);
    right.push([path[i][0] + ty * half, path[i][1] - tx * half]);
  }
  return [...left, ...right.reverse()];
}

/** Glyph factory. `t` is the stroke weight (fraction of the cap height). Each glyph returns { advance, shapes }. */
function glyphs(t) {
  const G = {};
  G.I = { advance: t, shapes: [shapeOf([[0, 0], [t, 0], [t, 1], [0, 1]])] };
  { // A
    const w = 0.98, a = 0.13, tl = t * 1.12, L = y => (w / 2 - a) * y, cb0 = 0.2, cb1 = cb0 + t * 0.78, ya = (w / 2 - tl) / (w / 2 - a);
    G.A = { advance: w, shapes: [shapeOf(
      [[0, 0], [L(1), 1], [w - L(1), 1], [w, 0], [w - tl, 0], [w - L(cb0) - tl, cb0], [L(cb0) + tl, cb0], [tl, 0]],
      [[[L(cb1) + tl, cb1], [w / 2, ya - 0.02], [w - L(cb1) - tl, cb1]]])] };
  }
  { // C: arc stroke, terminals cut square to the path
    const w = 0.98, rx = (w - t) / 2, ry = (1 - t * 0.96) / 2;
    G.C = { advance: w, shapes: [shapeOf(stroke(ellipse(w / 2, 0.5, rx, ry, rad(42), rad(318), 64), t * 0.98))] };
  }
  { // O
    const w = 1.04, rx = w / 2, ry = 0.5;
    G.O = { advance: w, shapes: [shapeOf(ellipse(w / 2, 0.5, rx, ry, 0, Math.PI * 2, 72), [ellipse(w / 2, 0.5, rx - t, ry - t * 0.96, 0, Math.PI * 2, 72).reverse()])] };
  }
  { // V
    const w = 1.0, tv = t * 1.3, fb = t * 0.8, k = (w / 2 - tv) / (w / 2 - fb / 2);
    G.V = { advance: w, shapes: [shapeOf([[0, 1], [tv, 1], [w / 2, 1 - k], [w - tv, 1], [w, 1], [w / 2 + fb / 2, 0], [w / 2 - fb / 2, 0]])] };
  }
  { // N
    const w = 0.94, s = t * 1.06, d = t * 1.55, ya = 0.3;
    G.N = { advance: w, shapes: [shapeOf([[0, 0], [0, 1], [d, 1], [w - s, ya], [w - s, 1], [w, 1], [w, 0], [w - d, 0], [s, 1 - ya], [s, 0]])] };
  }
  { // E
    const w = 0.74, s = t * 1.05, ah = t * 0.93, am = t * 0.86;
    G.E = { advance: w, shapes: [shapeOf([[0, 0], [0, 1], [w, 1], [w, 1 - ah], [s, 1 - ah], [s, 0.5 + am / 2], [w * 0.9, 0.5 + am / 2], [w * 0.9, 0.5 - am / 2], [s, 0.5 - am / 2], [s, ah], [w, ah], [w, 0]])] };
  }
  { // S: two tangent half-ellipses stroked as one path
    const w = 0.9, th = t * 0.84, rx = (w - th) / 2, ry = (1 - th) / 4, c1 = 1 - th / 2 - ry, c2 = th / 2 + ry;
    const top = ellipse(w / 2, c1, rx, ry, rad(28), rad(270), 56), bottom = ellipse(w / 2, c2, rx, ry, rad(90), rad(-152), 56).slice(1);
    G.S = { advance: w, shapes: [shapeOf(stroke([...top, ...bottom], th))] };
  }
  { // T
    const w = 0.86, th = t * 0.93, s = t * 1.08;
    G.T = { advance: w, shapes: [shapeOf([[0, 1], [w, 1], [w, 1 - th], [w / 2 + s / 2, 1 - th], [w / 2 + s / 2, 0], [w / 2 - s / 2, 0], [w / 2 - s / 2, 1 - th], [0, 1 - th]])] };
  }
  { // D
    const w = 0.98, s = t * 1.08, th = t * 0.93, xr = 0.42, rx = w - xr, ry = 0.5;
    G.D = { advance: w, shapes: [shapeOf(
      [[0, 0], [xr, 0], ...ellipse(xr, ry, rx, ry, rad(-90), rad(90), 40).slice(1, -1), [xr, 1], [0, 1]],
      [[[s, th], [s, 1 - th], [xr, 1 - th], ...ellipse(xr, ry, rx - s * 0.95, ry - th, rad(90), rad(-90), 40).slice(1, -1), [xr, th]]])] };
  }
  { // U
    const w = 0.94, th = t * 1.02, rx = (w - th) / 2, cy = th / 2 + rx, path = [[th / 2, 1], [th / 2, cy], ...ellipse(w / 2, cy, rx, rx, rad(180), rad(360), 48).slice(1, -1), [w - th / 2, cy], [w - th / 2, 1]];
    G.U = { advance: w, shapes: [shapeOf(stroke(path, th))] };
  }
  { // M
    const w = 1.2, s = t * 1.06, d = t * 1.5, vu = 0.26, ys = 0.56, b = t * 0.5;
    G.M = { advance: w, shapes: [shapeOf([[0, 0], [0, 1], [d, 1], [w / 2, vu], [w - d, 1], [w, 1], [w, 0], [w - s, 0], [w - s, ys], [w / 2 + b, 0], [w / 2 - b, 0], [s, ys], [s, 0]])] };
  }
  return G;
}

/**
 Builds the sign geometry (one merged BufferGeometry, metres).
 Local frame: x along the text and centred on 0, y up from the baseline (0) to the cap height, z the extrusion
 (back at 0, front at `depth`). Returns { geometry, width, missing }.
*/
export function buildSignGeometry({ text, capHeight, depth, weight, tracking, wordGap, bevel }) {
  const G = glyphs(weight), parts = [], missing = [];
  let cursor = 0;
  const advances = [];
  for (const ch of text.toUpperCase()) {
    if (ch === ' ') { cursor += wordGap; continue; }
    const glyph = G[ch];
    if (!glyph) { missing.push(ch); continue; }
    advances.push({ glyph, x: cursor }); cursor += glyph.advance + tracking;
  }
  const total = cursor - tracking;
  for (const { glyph, x } of advances) {
    const g = new THREE.ExtrudeGeometry(glyph.shapes, { depth: depth / capHeight - 2 * bevel / capHeight, bevelEnabled: true, bevelThickness: bevel / capHeight, bevelSize: bevel / capHeight, bevelSegments: 2, curveSegments: 16, steps: 1 });
    g.translate(x - total / 2, 0, 0);
    g.deleteAttribute('uv');
    parts.push(g);
  }
  // glyph units → metres; the extrusion was built in glyph units too, so z is rescaled by the same factor
  const merged = mergeGeometries(parts, false);
  parts.forEach(p => p.dispose());
  merged.scale(capHeight, capHeight, capHeight);
  merged.translate(0, 0, bevel);                        // back face of the bevel sits on z = 0
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  return { geometry: merged, width: total * capHeight, missing };
}

/** Fits a plane to a vertical façade profile z(y) and returns the sign pose. `profile(y)` returns the façade depth or null. */
export function fitSignPlane(profile, { bottom, capHeight, gap }) {
  const top = bottom + capHeight, z0 = profile(bottom), z1 = profile(top);
  if (z0 == null || z1 == null) return null;
  const slope = (z1 - z0) / capHeight, alpha = Math.atan2(z1 - z0, capHeight), cos = Math.cos(alpha);
  let clearance = 0;
  for (let i = 0; i <= 24; i++) {
    const y = bottom + capHeight * i / 24, z = profile(y);
    if (z != null) clearance = Math.max(clearance, (z - (z0 + slope * (y - bottom))) * cos);
  }
  return { alpha, standoff: clearance + gap, z0, slope };
}

export function createSign(config) {
  const { geometry, width, missing } = buildSignGeometry(config);
  const material = new THREE.MeshStandardMaterial({
    name: 'M_SignBlue', color: config.color, roughness: 0.4, metalness: 0.12, emissive: new THREE.Color(0x000000), emissiveIntensity: 0, side: THREE.FrontSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'SIGN_exterior_letters'; mesh.castShadow = true; mesh.receiveShadow = true;
  const group = new THREE.Group(); group.name = 'SIGN_exterior'; group.add(mesh);
  return {
    group, mesh, material, width, missing,
    setNight(t) { material.emissive.set(config.nightEmissive).multiplyScalar(1); material.emissiveIntensity = THREE.MathUtils.lerp(0, 0.5, t); },
    setOpacity(value) {
      const visible = value > 0.025; group.visible = visible;
      material.opacity = value; material.transparent = value < 0.995; material.depthWrite = value > 0.7;
    },
  };
}

/** Adopts the sign that ships inside the Blender export (SIGN_IACOVONE_STADIUM, baked from the same procedural glyphs and façade fit),
    so the runtime never builds a second copy. Same interface as createSign. */
export function adoptSign(mesh, config) {
  const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  Object.assign(material, { roughness: 0.4, metalness: 0.12 });
  if (!material.emissive) material.emissive = new THREE.Color(0x000000);
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.geometry.computeBoundingBox(); const box = mesh.geometry.boundingBox;
  return {
    group: mesh, mesh, material, width: box.max.x - box.min.x, missing: [], source: 'blender',
    setNight(t) { material.emissive.set(config.nightEmissive); material.emissiveIntensity = THREE.MathUtils.lerp(0, 1.0, t); },   // back-lit letters at night: twice the previous glow so the sign stays the brightest element of the façade
    setOpacity(value) { mesh.visible = value > 0.025; material.opacity = value; material.transparent = value < 0.995; material.depthWrite = value > 0.7; },
  };
}
