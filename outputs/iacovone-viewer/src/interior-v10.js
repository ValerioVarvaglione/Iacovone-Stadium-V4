/* V10 interior experiment (?int=v10, dev server / LAN preview only). Viewer-side companion of outputs/v10-experiment/stages/stage20_interior_v10.py.
   Hooks in scene-3d.js: `INT_V10?.tuneModel(stadium)` before the seats are created, `INT_V10?.widenSeats(seats)` right after.
   - widenSeats: the real seats are contiguous (≈ 0.5 m pitch) but the layout places one every 0.9 m (ids/positions untouched), which reads as "dots on dark ground" (V10_INTERIOR_ANALYSIS.md).
     The SHARED seat geometries are stretched along the row (x) per level of detail: positions/ids/instances are NOT touched. Factors are ESTIMATED visual compensation, not a real seat width.
   - tuneModel: nets use alpha-to-coverage (no sorting, no depth artefacts, faint at distance), glass panels are blended without depth write; R2: procedural concrete micro-relief (world-space noise,
     one 128 px tileable texture generated at start, no asset) on the concrete materials of the pitch surround and aisles. */
import * as THREE from 'three';

export const SEAT_WIDTH = { lod0: 1.2, lod1: 1.7, lod2: 1.78 };       // 0.5 m shell -> 0.65 / 0.85 / 0.89 m on a 0.9 m pitch
export function widenSeats(seatRenderer, factors = SEAT_WIDTH) {
  const k = [factors.lod0, factors.lod1, factors.lod2], done = new Set();
  for (const mesh of seatRenderer.bodies) {
    const g = mesh.geometry; if (done.has(g)) continue; done.add(g);
    const f = k[mesh.userData.level] ?? 1, p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      p.setX(i, p.getX(i) * f);
      if (n) { const nx = n.getX(i) / f, ny = n.getY(i), nz = n.getZ(i), l = Math.hypot(nx, ny, nz) || 1; n.setXYZ(i, nx / l, ny / l, nz / l); }
    }
    p.needsUpdate = true; if (n) n.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere();
  }
  for (const mesh of seatRenderer.bodies) mesh.computeBoundingSphere();
}
let noiseTex = null;
function concreteNoise() {                       // 128 px tileable value noise (R2: replaces a normal-map asset)
  if (noiseTex) return noiseTex;
  const N = 128, d = new Uint8Array(N * N * 4), G = 16, lat = new Float32Array(G * G);
  let seed = 1234567; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < G * G; i++) lat[i] = rnd();
  const sm = t => t * t * (3 - 2 * t);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0, a = 0.55, f = 1, tot = 0;
    for (let o = 0; o < 3; o++, a *= 0.5, f *= 2) {
      const g = G / 2 * f, fx = x / N * g, fy = y / N * g, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = sm(fx - x0), ty = sm(fy - y0), m = Math.min(G, Math.round(g));
      const Lw = (i, j) => lat[(((j % m) + m) % m) * G + (((i % m) + m) % m)];
      v += a * ((Lw(x0, y0) * (1 - tx) + Lw(x0 + 1, y0) * tx) * (1 - ty) + (Lw(x0, y0 + 1) * (1 - tx) + Lw(x0 + 1, y0 + 1) * tx) * ty); tot += a;
    }
    const k = (y * N + x) * 4, h = Math.max(0, Math.min(255, Math.round(v / tot * 255)));
    d[k] = d[k + 1] = d[k + 2] = h; d[k + 3] = 255;
  }
  noiseTex = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.minFilter = THREE.LinearMipmapLinearFilter; noiseTex.magFilter = THREE.LinearFilter; noiseTex.generateMipmaps = true; noiseTex.needsUpdate = true;
  return noiseTex;
}
export const CONCRETE = { names: new Set(['V10I_wall_concrete', 'V10I_aisle_concrete', 'V10I_tech_pad', 'M_Concrete.004']), scale: 1.6, bump: 0.004, contrast: 0.22 };
function patchConcrete(m) {
  if (m.userData.v10Concrete) return; m.userData.v10Concrete = true;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    prev?.call(m, shader, renderer);
    shader.uniforms.uCNoise = { value: concreteNoise() }; shader.uniforms.uCScale = { value: CONCRETE.scale }; shader.uniforms.uCBump = { value: CONCRETE.bump }; shader.uniforms.uCContrast = { value: CONCRETE.contrast };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCW; varying vec3 vCN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCW = (modelMatrix * vec4(transformed, 1.0)).xyz; vCN = normalize(mat3(modelMatrix) * normal);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vCW; varying vec3 vCN; uniform sampler2D uCNoise; uniform float uCScale, uCBump, uCContrast;
      float cFade = 1.0;
      float concreteH() {
        vec3 n = abs(normalize(vCN)); vec2 p = n.y > 0.6 ? vCW.xz : (n.x > n.z ? vCW.zy : vCW.xy);
        float fw = length(fwidth(p));                                               // metres per pixel: the relief fades out with distance (no aliasing, no cost far away)
        cFade = 1.0 - smoothstep(0.006, 0.03, fw);
        return 0.6 * texture2D(uCNoise, p / uCScale).r + 0.4 * mix(0.5, texture2D(uCNoise, p / (uCScale * 0.23) + 0.37).r, 1.0 - smoothstep(0.004, 0.02, fw));
      }
      vec3 concreteBump(vec3 surfPos, vec3 surfNorm, vec2 dHdxy, float faceDirection) {
        vec3 sx = dFdx(surfPos), sy = dFdy(surfPos); vec3 R1 = cross(sy, surfNorm), R2 = cross(surfNorm, sx);
        float fDet = dot(sx, R1) * faceDirection; vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
        return normalize(abs(fDet) * surfNorm - vGrad);
      }`)
      // anchor on map_fragment: vertex-ao.js replaces color_fragment with a comment on AO-baked materials, which used to leave `cH` undeclared
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat cH = concreteH(); diffuseColor.rgb *= 1.0 + (cH - 0.5) * 2.0 * uCContrast * (0.4 + 0.6 * cFade);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = concreteBump(-vViewPosition, normal, vec2(dFdx(cH), dFdy(cH)) * uCBump * cFade, faceDirection);');
  };
  m.customProgramCacheKey = () => 'v10-concrete'; m.needsUpdate = true;
}
export function tuneModel(stadium) {
  stadium.traverse(object => {
    if (!object.isMesh) return;
    for (const m of Array.isArray(object.material) ? object.material : [object.material]) {
      if (!m) continue;
      if (m.name === 'V10I_goal_net') { m.transparent = false; m.alphaTest = 0.08; m.alphaToCoverage = true; m.depthWrite = true; m.side = THREE.DoubleSide; if (m.map) m.map.anisotropy = 8; }
      else if (m.name === 'V10I_glass') { m.transparent = true; m.depthWrite = false; m.side = THREE.DoubleSide; }
      else if (CONCRETE.names.has(m.name) && m.isMeshStandardMaterial) patchConcrete(m);
    }
  });
}
