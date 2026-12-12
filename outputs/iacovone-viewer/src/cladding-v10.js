import * as THREE from 'three';

/*
 V10 material pilot (rev. 2) — silver aluminium skin and standing-seam roof. ?clad=A|B|C|U (default stays the V9 expanded-metal look until the owner approves one).
 Reference (private photos 3, 5, 7, 9; see docs/v10/V10_PHOTOGRAPHIC_AUDIT.md): SOLID silver aluminium, coarse quilted diamond relief, long curved VERTICAL panel strips with strong
 panel-to-panel brightness drift, light roof with dense fine ribs and few joints. All sizes below are ESTIMATED from photos without a dimensional reference: tuning values, not survey data.

 What changed against rev. 1 (diagnosis in docs/v10/V10_CLADDING_DIAGNOSIS.md, "Verifica pipeline materiale"):
  * No UV dependence. The mesh UVs were a per-vertex planar projection (sign/axis flips on corners, degenerate on the 14 cm prism edges) and the GLB tangents did not match them. The shader now derives a
    continuous ring coordinate s (metres along the rounded-rectangle plan of the shell) from the world position: tone strips, joints, ribs and the relief all use it, so there is no seam on curved
    corners and nothing depends on the (soon replaced) module mesh. Geometry that carries its own tile UVs (FACADE_V10_skin, {ownUV:true}) uses them ONLY for the panel index (tone strips coincide with the real panels and grooves); the relief scale stays metric (tiles are 1.0-4.3 m wide in the sample).
  * No baked seam lines in any colour map (that was the straight square grid of variant A). A has NO texture at all; B/C/U share one 512 px relief map (4 diagonal cells of 18 cm per 0.72 m tile).
  * Tone drift = long vertical strips (1.2 m) with a wandering, slightly curved edge, a slow vertical drift and a soft lateral gradient inside each strip; faded towards the mean tone by derivatives.
   A  optimised PBR  : strips + joints in colour/roughness only, no textures
   B  PBR + relief    : A + quilted relief in a tangent-space map (mipmapped, always sampled)
   C  advanced        : B + deeper relief, brushed streaks, per-strip oil-canning
   U  unified (LOD)   : A-like shading beyond ~35 m / when a relief cell gets under ~5 px; the relief map is only sampled (and blended in) close up. Same program for facade LOD, no extra draw calls.
*/
export const CLAD = { tile: 1.2, strip: 1.2, cell: 0.18, reliefTile: 0.72, variants: ['A', 'B', 'C', 'U', 'P', 'Q'],
  facadePlan: { hx: 96.3, hz: 74.3, R: 23.7 }, roofPlan: { hx: 95, hz: 73, R: 23 }, roofRib: 0.45, roofSheet: 26, roofTransverse: 14 };
/** shared uniforms of the physical (P/Q) shaders; environment-v10.js drives uNight (0 day ... 1 night) */
export const CLAD_UNI = { uNight: { value: 0 }, uNightLed: { value: 0 }, uLedSat: { value: 0.40 }, uLedBoost: { value: 1.2 } };   // uNightLed (R2, night-v10.js): 0 = V10 warm lamp glow, 1 = LED wash (blue -> magenta -> red around the ring, photo 10)
const perimeter = ({ hx, hz, R }) => 4 * (hx - R) + 4 * (hz - R) + 2 * Math.PI * R;

/** Quilted relief tile (4 x 4 diagonal diamonds, `cell` = diagonal in metres): height is a pillow per diamond, creases on the lattice lines. Returns a tangent-space normal map. */
function reliefNormalMap(size, depth, renderer) {
  const cells = CLAD.reliefTile / CLAD.cell, h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const a = ((x + y) / size * cells) % 1, b = (((x - y) / size * cells) % 1 + 1) % 1;
    h[y * size + x] = Math.pow(Math.sin(Math.PI * a) * Math.sin(Math.PI * b), 0.8);
  }
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)], perM = size / CLAD.reliefTile / 2;   // texels per metre / 2 (central difference)
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const g = canvas.getContext('2d'), image = g.createImageData(size, size), d = image.data;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * perM * depth, dy = (at(x, y + 1) - at(x, y - 1)) * perM * depth, l = Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
    d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;   // canvas y runs down = texture v runs up (flipY): G = -dh/dv
  }
  g.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas); texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.anisotropy = Math.min(8, renderer?.capabilities.getMaxAnisotropy?.() ?? 4);
  return texture;      // NoColorSpace (data), mipmapped (trilinear + anisotropy)
}
export function createCladdingMaps(variant, renderer) {
  if (variant === 'A' || variant === 'P' || variant === 'Q') return {};                         // A samples no texture at all
  return { normal: reliefNormalMap(512, variant === 'C' ? 0.016 : 0.011, renderer) };
}

/** Legacy entry point kept for the scene hook. Rev. 2 does not use mesh UVs for the module skin (see header); what it must do is drop the GLB 'tangent' attribute:
    it was authored for the per-module UVs, and with any other mapping it points the wrong way (half of the facade faces and 2/3 of the roof faces, measured). */
export function projectCladdingUVs(geometry) { geometry.deleteAttribute('tangent'); return geometry; }

const GLSL_COMMON = (plan) => `
  varying vec3 vClWorld;
  float clHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float clVN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(clHash(i), clHash(i + vec2(1.0, 0.0)), f.x), mix(clHash(i + vec2(0.0, 1.0)), clHash(i + vec2(1.0, 1.0)), f.x), f.y); }
  /* arc length s (m) along a rounded-rectangle contour (hx, hz, R) running +x along the +z side (so u grows to the right seen from outside), signed outward offset and outward 2D normal */
  float clContour(vec2 p, vec3 plan, out float off, out vec2 n2) {
    vec2 c = plan.xy - plan.z, a = abs(p), sg = vec2(p.x < 0.0 ? -1.0 : 1.0, p.y < 0.0 ? -1.0 : 1.0), q = a - c;
    float lx = 2.0 * c.x, lz = 2.0 * c.y, arc = 1.5707963 * plan.z, s;
    if (q.x > 0.0 && q.y > 0.0) {
      off = length(q) - plan.z; n2 = sg * normalize(q);
      if (sg.x > 0.0 && sg.y > 0.0) s = lx + atan(q.x, q.y) * plan.z;
      else if (sg.x > 0.0) s = lx + arc + lz + atan(q.y, q.x) * plan.z;
      else if (sg.y < 0.0) s = lx + arc + lz + arc + lx + atan(q.x, q.y) * plan.z;
      else s = lx + arc + lz + arc + lx + arc + lz + atan(q.y, q.x) * plan.z;
    } else if (q.y > 0.0 || (q.x <= 0.0 && plan.y - a.y < plan.x - a.x)) {
      off = a.y - plan.y; n2 = vec2(0.0, sg.y);
      s = sg.y > 0.0 ? p.x + c.x : lx + arc + lz + arc + (c.x - p.x);
    } else {
      off = a.x - plan.x; n2 = vec2(sg.x, 0.0);
      s = sg.x > 0.0 ? lx + arc + (c.y - p.y) : lx + arc + lz + arc + lx + arc + (p.y + c.y);
    }
    return s;
  }
  ${plan}`;
const vec3of = p => `vec3(${p.hx.toFixed(2)}, ${p.hz.toFixed(2)}, ${p.R.toFixed(2)})`;

function hookWorld(shader, { ownUV = false, extra = '' } = {}) {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vClWorld;${ownUV ? '\nvarying vec2 vClUv;' : ''}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\nvClWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;${ownUV ? '\nvClUv = uv;' : ''}`);
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>${extra}`);
}

/** Facade skin: solid silver aluminium. Replaces the V9 perforated look. options.ownUV: geometry with its own continuous tile UVs (u = ring arclength, v = profile arclength, ~1.2 m tiles). */
export function applyCladding(material, variant, maps, { ownUV = false } = {}) {
  if (variant === 'P' || variant === 'Q') return applyAluminium(material, variant, { ownUV });
  Object.assign(material, { map: null, roughnessMap: null, normalMap: null, alphaMap: null, alphaTest: 0, color: new THREE.Color(0xdfe3e6), metalness: variant === 'A' ? 0.78 : 0.86, roughness: variant === 'A' ? 0.46 : 0.42, side: THREE.DoubleSide, envMapIntensity: 0.85 });
  const relief = variant !== 'A', unified = variant === 'U', fancy = variant === 'C';
  material.userData.cladding = variant;
  material.onBeforeCompile = shader => {
    const plan = CLAD.facadePlan, strips = Math.round(perimeter(plan) / CLAD.strip);
    hookWorld(shader, { ownUV, extra: `${GLSL_COMMON(`#define CL_PLAN ${vec3of(plan)}\n  #define CL_STRIPS ${strips}.0\n  #define CL_TILE ${CLAD.tile.toFixed(3)}\n  #define CL_CELL ${CLAD.cell.toFixed(3)}\n  #define CL_RTILE ${CLAD.reliefTile.toFixed(3)}${ownUV ? '\n  varying vec2 vClUv;\n  #define CL_OWN_UV' : ''}`)}${relief ? '\n  uniform sampler2D uClRelief;' : ''}` });
    if (relief) shader.uniforms.uClRelief = { value: maps.normal };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float clOff; vec2 clN2;
        float clS = clContour(vClWorld.xz, CL_PLAN, clOff, clN2);
        #ifdef CL_OWN_UV
          float clStrip = vClUv.x; float clKk = floor(clStrip);      // panel index = tile column of the mesh (tiles are 1.0-4.3 m wide in the sample: only used for tone, never for the relief scale)
        #else
          float clWy = vClWorld.y - 18.5;
          // strip edge: parabolic bow following the shell section + a slow wander, so the joints are long, smooth, slightly curved vertical lines (photos 3, 5, 7)
          float clStrip = (clS + 0.0035 * clWy * clWy + 0.9 * (clVN(vec2(clS * 0.06, vClWorld.y * 0.05)) - 0.5)) / CL_TILE;
          float clKk = mod(floor(clStrip), CL_STRIPS);
        #endif
        vec2 clPos = vec2(clS, vClWorld.y);
        float clFx = clStrip - floor(clStrip), clPix = fwidth(clStrip);              // strip fraction, strips per pixel
        float clAa = 1.0 - smoothstep(0.30, 0.90, clPix);                              // tone drift fades to the mean tone when strips shrink under ~3 px (no moire)
        float clYy = vClWorld.y / 8.0, clYi = floor(clYy);
        float clVert = mix(clHash(vec2(clKk, clYi + 11.0)), clHash(vec2(clKk, clYi + 12.0)), smoothstep(0.0, 1.0, clYy - clYi)) - 0.5;
        float clTone = (clHash(vec2(clKk, 1.0)) - 0.5) * ${variant === 'A' ? '0.22' : '0.26'} + clVert * 0.11 + (clFx - 0.5) * (clHash(vec2(clKk, 5.0)) - 0.5) * 0.12;
        float clLowDirt = 1.0 - smoothstep(12.4, 16.5, vClWorld.y);
        diffuseColor.rgb *= 1.0 + clAa * clTone - 0.04 * clLowDirt;
        #ifndef CL_OWN_UV
          float clJw = 0.010 / CL_TILE, clJh = max(clJw, clPix), clJl = (1.0 - min(1.0, min(clFx, 1.0 - clFx) / clJh)) * clJw / clJh;   // 1 cm joint, energy preserving when sub-pixel
          diffuseColor.rgb *= 1.0 - 0.28 * clJl;
        #else
          float clJl = 0.0;
        #endif`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (clHash(vec2(clKk, 9.0)) - 0.5) * ${variant === 'A' ? '0.06' : '0.12'} + clJl * 0.2${fancy ? ' + (clHash(vec2(floor(clPos.x * 220.0), 4.0)) - 0.5) * 0.12 * (1.0 - smoothstep(0.004, 0.02, fwidth(clPos.x)))' : ''}, 0.22, 0.85);`);
    if (relief) shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 clNg = inverseTransformDirection(nonPerturbedNormal, viewMatrix), clNc = inverseTransformDirection(normal, viewMatrix);
          #ifdef CL_OWN_UV
            // pillowed, continuous skin: v is the profile arclength of the mesh (continuous across rows; tiles are 1.15-1.3 m per row, so the scale differs by <= ~6 %).
            // A per-pixel slope correction (y / sqrt(1 - ny^2)) is NOT integrable on a curved panel: it warped the relief into arcs and changed its scale between rows.
            vec2 clRp = vec2(clS, vClUv.y * CL_TILE);
          #else
            vec2 clRp = vec2(clS, vClWorld.y / max(0.3, sqrt(max(0.0, 1.0 - clNg.y * clNg.y))));   // flat module quads: constant normal per face, so this is exact metres along the slope
          #endif
          vec2 clRuv = clRp / CL_RTILE, clGx = dFdx(clRuv), clGy = dFdy(clRuv);
          // tangent frame from the derivatives of OUR coordinates (T = dP/ds, B = dP/dv): always consistent with the lookup, whatever the mesh tangents say
          vec3 clDp1 = dFdx(vClWorld), clDp2 = dFdy(vClWorld); vec2 clDu1 = dFdx(clRp), clDu2 = dFdy(clRp);
          vec3 clP2 = cross(clDp2, clNg), clP1 = cross(clNg, clDp1), clT = clP2 * clDu1.x + clP1 * clDu2.x, clB = clP2 * clDu1.y + clP1 * clDu2.y;
          float clInv = inversesqrt(max(max(dot(clT, clT), dot(clB, clB)), 1e-12)); clT *= clInv; clB *= clInv;
          ${unified ? 'float clPxM = max(length(vec2(dFdx(clRp.x), dFdy(clRp.x))), length(vec2(dFdx(clRp.y), dFdy(clRp.y)))); float clW = (1.0 - smoothstep(0.010, 0.030, clPxM)) * (1.0 - smoothstep(22.0, 45.0, length(vViewPosition)));' : 'float clW = 1.0;'}
          if (clW > 0.004) {
            vec2 clRo = clRuv + vec2(clHash(vec2(clKk, 21.0)), clHash(vec2(clKk, 22.0)));      // every strip starts the quilting at another phase (as in photo 7)
            vec3 clMn = textureGrad(uClRelief, clRo, clGx, clGy).xyz * 2.0 - 1.0; clMn.xy *= clW;
            ${fancy ? 'vec2 clLean = vec2((clFx - 0.5) * (clHash(vec2(clKk, 31.0)) - 0.5) * 0.30, (clHash(vec2(clKk, 32.0)) - 0.5) * 0.06); clMn.xy += clLean;   // oil-canning: every panel leans a little differently' : ''}
            vec3 clNw = normalize(clT * clMn.x + clB * clMn.y + clNc * clMn.z);
            normal = normalize((viewMatrix * vec4(clNw, 0.0)).xyz);
            roughnessFactor = clamp(roughnessFactor + (1.0 - clMn.z) * 0.9, 0.22, 0.9);        // the crease facets scatter more than the pillow tops
          }
        }`);
  };
  material.customProgramCacheKey = () => `iacovone-cladding-v10r2-${variant}${ownUV ? '-uv' : ''}`;
  material.needsUpdate = true; return material;
}

/** Roof: pale silver standing-seam sheets. Colour: tone per sheet (26 m), sheet joints, staggered cross joints, slow drift. Ribs (0.45 m): normal corrugation in B/C, distance-weighted in U,
    always faded by derivative towards the mean (slightly darker, rougher) tone instead of vanishing. A = no ribs. Uses world position only (the module roof, the continuous membrane
    of the sample and the future replacement all work the same). */
export function applyRoofSeams(material, variant) {
  if (variant === 'P' || variant === 'Q') return applyRoofPhysical(material, variant);
  Object.assign(material, { map: null, normalMap: null, roughnessMap: null, metalnessMap: null, roughness: 0.5, metalness: 0.4, envMapIntensity: 0.7 });
  material.color.set(0xd5dade);
  material.userData.cladding = variant;
  const ribs = variant !== 'A', unified = variant === 'U', fancy = variant === 'C';
  material.onBeforeCompile = shader => {
    const plan = CLAD.roofPlan, sheets = Math.round(perimeter(plan) / CLAD.roofSheet);
    hookWorld(shader, { extra: GLSL_COMMON(`#define CL_PLAN ${vec3of(plan)}\n  #define CL_SHEETS ${sheets}.0`) });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float clOff; vec2 clN2;
        float clS = clContour(vClWorld.xz, CL_PLAN, clOff, clN2);
        float clSh = clS / ${CLAD.roofSheet.toFixed(2)}, clK = floor(clSh), clKk = mod(clK, CL_SHEETS), clFx = clSh - clK, clShPix = fwidth(clSh);
        float clAa = 1.0 - smoothstep(0.25, 0.8, clShPix);
        float clTone = (clHash(vec2(clKk, 41.0)) - 0.5) * 0.12 + (clVN(vec2(clS * 0.08, clOff * 0.12)) - 0.5) * 0.05;
        diffuseColor.rgb *= 1.0 + clAa * clTone;
        float clJw = 0.12 / ${CLAD.roofSheet.toFixed(2)}, clJh = max(clJw, clShPix), clJl = (1.0 - min(1.0, min(clFx, 1.0 - clFx) / clJh)) * clJw / clJh;     // sheet joint (batten), energy preserving
        float clTd = (-clOff + clHash(vec2(clKk, 43.0)) * ${CLAD.roofTransverse.toFixed(1)}) / ${CLAD.roofTransverse.toFixed(1)}, clTf = clTd - floor(clTd), clTpx = fwidth(clTd);
        float clTw = 0.08 / ${CLAD.roofTransverse.toFixed(1)}, clTh = max(clTw, clTpx), clTl = (1.0 - min(1.0, min(clTf, 1.0 - clTf) / clTh)) * clTw / clTh;   // staggered transverse joint
        diffuseColor.rgb *= 1.0 - 0.20 * clJl - 0.14 * clTl;
        float clRc = clS / ${CLAD.roofRib.toFixed(3)}, clRfw = fwidth(clRc);
        float clRibAa = 1.0 - smoothstep(0.18, 0.5, clRfw);                              // rib amplitude: 1 = resolved, 0 = averaged
        diffuseColor.rgb *= 1.0 - 0.035 * (1.0 - clRibAa);                                 // the average of lit and shaded rib flanks is a little darker than the flat pan`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (clHash(vec2(clKk, 47.0)) - 0.5) * 0.10 + (clJl + clTl) * 0.15 + 0.10 * (1.0 - clRibAa), 0.25, 0.85);`);
    if (ribs) shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        ${unified ? 'float clRw = clRibAa * (1.0 - smoothstep(70.0, 190.0, length(vViewPosition)));' : 'float clRw = clRibAa;'}
        vec3 clTw = vec3(clN2.y, 0.0, -clN2.x), clNw = inverseTransformDirection(normal, viewMatrix);
        clTw = normalize(clTw - clNw * dot(clTw, clNw));
        float clTilt = (sin(6.2831853 * clRc) + 0.35 * sin(12.566371 * clRc)) * ${fancy ? '0.22' : '0.18'} * clRw;
        normal = normalize((viewMatrix * vec4(normalize(clNw + clTw * clTilt), 0.0)).xyz);
      }`);
  };
  material.customProgramCacheKey = () => `iacovone-roofseams-v10r2-${variant}`;
  material.needsUpdate = true; return material;
}


/* ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
 P / Q — physical aluminium (cycle 3). Method change against A/B/C/U: the tone variation is NO LONGER painted into the albedo. The skin is metalness 1 (F0 of aluminium, no diffuse term, so no white-plastic
 look) and every panel carries a small, smooth normal field (panel lean, oil-canning dish, 1-3 m waviness) so the large reflection gradients between panels, rows and sun/shade sides come from the
 environment itself (lighting-v10.js: warm sun side / cool sky / dark ground bounce). Relief and joints are per-pixel and ANALYTIC (no texture, no mesh UV, no mesh tangent): normal slopes in a frame built from
 the contour of the shell (T along the ring, B up the surface). Every sub-pixel feature is turned into roughness (slope variance), never into a tone shift: no moire, no shimmer.
   P  physical: quilted relief + panel warp + joints + brushed streaks (+ faint orange peel)
   Q  P with stronger relief, stronger warp and a visible orange peel / micro-scratches (cost: ~3 more noise taps, near-field only)
 All sizes are ESTIMATED (no survey): panel 1.2 m wide, rows of ~1.8 m staggered per strip, relief cell 0.24 m, joints 1.6 cm.
 ─────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
const GLSL_PHYS = `
  float clH1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
  float clH2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float clVN2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(clH2(i), clH2(i + vec2(1.0, 0.0)), f.x), mix(clH2(i + vec2(0.0, 1.0)), clH2(i + vec2(1.0, 1.0)), f.x), f.y); }
  uniform float uNight, uNightLed, uLedSat, uLedBoost;
  vec3 clLedColour(float ph){ float t = 0.5 + 0.5 * sin(ph * 12.56637); vec3 c = mix(vec3(0.10, 0.30, 1.0), vec3(1.0, 0.13, 0.20), t); return mix(vec3(1.0), c * 1.15, uLedSat); }`;

function applyAluminium(material, variant, { ownUV = false } = {}) {
  const Q = variant === 'Q';
  Object.assign(material, { map: null, roughnessMap: null, normalMap: null, metalnessMap: null, alphaMap: null, alphaTest: 0, color: new THREE.Color(0xf0f3f6), metalness: 1.0, roughness: Q ? 0.46 : 0.50, side: THREE.DoubleSide, envMapIntensity: 1.3 });
  material.userData.cladding = variant;
  material.onBeforeCompile = shader => {
    const plan = CLAD.facadePlan, strips = Math.round(perimeter(plan) / CLAD.strip), per = perimeter(plan);
    hookWorld(shader, { ownUV, extra: `${GLSL_COMMON(`#define CL_PLAN ${vec3of(plan)}\n  #define CL_PER ${per.toFixed(2)}\n  #define CL_STRIPS ${strips}.0\n  #define CL_TILE ${CLAD.tile.toFixed(3)}\n  #define CL_SSCALE ${(strips * CLAD.tile / per).toFixed(6)}\n  #define CL_D 0.24\n  #define CL_ROW 1.8${Q ? '\n  #define CL_Q' : ''}${ownUV ? '\n  varying vec2 vClUv;\n  #define CL_OWN_UV' : ''}`)}${GLSL_PHYS}` });
    shader.uniforms.uNight = CLAD_UNI.uNight; shader.uniforms.uNightLed = CLAD_UNI.uNightLed; shader.uniforms.uLedSat = CLAD_UNI.uLedSat; shader.uniforms.uLedBoost = CLAD_UNI.uLedBoost;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float clOff; vec2 clN2;
        float clS0 = clContour(vClWorld.xz, CL_PLAN, clOff, clN2), clS = clS0 * CL_SSCALE;
        #ifdef CL_OWN_UV
          float clV = vClUv.y * CL_TILE;
        #else
          float clV = vClWorld.y / max(0.3, sqrt(max(0.0, 1.0 - clN2.x * clN2.x * 0.0)));
        #endif
        float clFpx = length(dFdx(vClWorld)) + length(dFdy(vClWorld));                  // pixel footprint on the surface (m), robust at the contour seam
        // panel grid: strips of 1.2 m with a slightly bowed edge, rows of ~1.8 m staggered per strip
        float clBow = 0.0042 * (clV - 9.0) * (clV - 9.0) + 0.35 * (clVN(vec2(clS * 0.05, clV * 0.04)) - 0.5);
        float clStrip = (clS + clBow) / CL_TILE, clKf = floor(clStrip), clKk = mod(clKf, CL_STRIPS), clFx = clStrip - clKf;
        float clRowF = clV / CL_ROW + clH1(clKk + 3.0) * 4.0, clRk = floor(clRowF), clFy = clRowF - clRk;
        vec2 clPid = vec2(clKk, clRk);
        float clPH1 = clH2(clPid + 1.7), clPH2 = clH2(clPid + 5.3), clPH3 = clH2(clPid + 9.1), clPH4 = clH2(clPid + 13.7);
        // joints: 1.6 cm gaps, energy preserving when sub-pixel
        float clJw = 0.008, clJh = max(clJw, clFpx * 0.8);
        float clEv = min(clFx, 1.0 - clFx) * CL_TILE, clEh = min(clFy, 1.0 - clFy) * CL_ROW;
        float clJv = (1.0 - min(1.0, clEv / clJh)) * clJw / clJh, clJr = (1.0 - min(1.0, clEh / clJh)) * clJw / clJh * 0.6;
        float clJl = max(clJv, clJr);
        diffuseColor.rgb *= 1.0 + (clPH1 - 0.5) * 0.02 - 0.45 * clJl;
        float clDirt = 1.0 - smoothstep(0.0, 14.0, vClWorld.y);
        diffuseColor.rgb *= 1.0 - 0.07 * clDirt * (0.5 + 0.5 * clVN2(vec2(clS * 0.9, clV * 0.05)));
        float clRain = clVN2(vec2(clS * 6.0, clV * 0.12 + clKk)); diffuseColor.rgb *= 1.0 - 0.045 * smoothstep(0.55, 0.95, clRain) * (1.0 - clJl);   // faint vertical run-off streaks`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float clAaRel = 1.0 - smoothstep(0.20, 0.55, clFpx / CL_D), clLostRel = 1.0 - clAaRel;
        float clStreakAa = 1.0 - smoothstep(0.004, 0.012, clFpx);
        float clRough = roughnessFactor + (clPH2 - 0.5) * 0.05 + clJl * 0.30
                      + clStreakAa * (clVN2(vec2(clS * 170.0, 0.5)) - 0.5) * (${Q ? '0.14' : '0.09'});                     // rolled-sheet streaks along the panel
        float clSlopeRms = ${Q ? '0.20' : '0.15'};
        float clR4 = pow(clRough, 4.0) + clLostRel * clSlopeRms * clSlopeRms * 0.35;                                 // detail lost below the pixel = slope variance, not a tone shift
        // R2 micro-scratches: sparse long hairlines along the rolled sheet (anisotropic noise, thresholded); they scatter light = rougher, never a tone shift; fade out with the pixel footprint (no shimmer)
        float clScrAa = 1.0 - smoothstep(0.012, 0.06, clFpx);
        float clScr = smoothstep(0.80, 0.93, clVN2(vec2(clS * 61.0, clV * 1.7) + clPid * 7.3)) * smoothstep(0.55, 0.9, clVN2(vec2(clS * 9.0 + 3.0, clV * 0.5) + clPid * 2.1)) * clScrAa;
        float clScr2 = smoothstep(0.84, 0.95, clVN2(vec2(clS * 3.0 + clV * 5.5, clV * 9.0 - clS * 1.4))) * clScrAa;                    // crossing scuffs
        clR4 += (clScr * 0.10 + clScr2 * 0.05);
        // R2 grazing: at glancing angles the micro-relief shadows the mirror: roughness rises with (1 - N.V)^3, so a low camera sees a satin sheen, not a chrome-plastic skylight
        float clNV = abs(dot(normalize(vNormal), normalize(vViewPosition)));
        clR4 += 0.07 * pow(1.0 - clNV, 3.0);
        roughnessFactor = clamp(pow(clR4, 0.25), 0.2, 0.9);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 1.0, 1.0 - uNight);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 clNg = inverseTransformDirection(nonPerturbedNormal, viewMatrix);
          vec3 clT = vec3(clN2.y, 0.0, -clN2.x); clT = normalize(clT - clNg * dot(clT, clNg));
          vec3 clB = cross(clNg, clT); if (dot(clB, vec3(0.0, 1.0, 0.0)) < 0.0) clB = -clB;
          // 1. panel warp: lean + oil-canning dish + 1-3 m waviness (smooth: becomes reflection gradients)
          float clWs = (clH1(clKk + 2.0) - 0.5) * ${Q ? '0.030' : '0.020'} + (clPH3 - 0.5) * ${Q ? '0.010' : '0.005'} + (clFx - 0.5) * (clPH4 - 0.5) * ${Q ? '0.07' : '0.03'};
          float clWv = (clH1(clKk + 7.0) - 0.5) * ${Q ? '0.016' : '0.010'} + (clPH4 - 0.5) * 0.004 + (clFy - 0.5) * (clPH1 - 0.5) * ${Q ? '0.03' : '0.012'};
          vec2 clWp = vec2(clS * 0.62, clV * 0.41) + clPid * 3.7;
          float clWa = ${Q ? '0.06' : '0.045'}, clE = 0.08;
          float clW0 = clVN2(clWp);
          clWs += (clVN2(clWp + vec2(clE, 0.0)) - clW0) / clE * clWa * 0.55;
          clWv += (clVN2(clWp + vec2(0.0, clE)) - clW0) / clE * clWa * 0.55;
          // 2. quilted relief (diamond pillows, analytic), phase per panel
          float clU = (clS + clPH1 * CL_D) / CL_D + clV / CL_D, clWq = (clS + clPH1 * CL_D) / CL_D - clV / CL_D;
          float clA1 = 6.2831853 * clU, clA2 = 6.2831853 * clWq;
          float clRs = (sin(clA1) + sin(clA2) + 0.30 * (sin(2.0 * clA1) + sin(2.0 * clA2))), clRv = (sin(clA1) - sin(clA2) + 0.30 * (sin(2.0 * clA1) - sin(2.0 * clA2)));
          float clAmp = ${Q ? '0.15' : '0.11'} * clAaRel;
          clWs += clRs * clAmp * 0.5; clWv += clRv * clAmp * 0.5;
          // 3. orange peel / micro scratches: near field only
          if (clFpx < 0.03) {
            float clPf = 1.0 - smoothstep(0.012, 0.03, clFpx), clPe = 0.012;
            vec2 clPp = vec2(clS, clV) / ${Q ? '0.035' : '0.05'};
            float clP0 = clVN2(clPp);
            clWs += (clVN2(clPp + vec2(clPe * 20.0, 0.0)) - clP0) * clPf * ${Q ? '0.10' : '0.05'};
            clWv += (clVN2(clPp + vec2(0.0, clPe * 20.0)) - clP0) * clPf * ${Q ? '0.10' : '0.05'};
          }
          clWs += (clScr - clScr2) * 0.05 * (clH2(clPid + 3.3) > 0.5 ? 1.0 : -1.0) * (1.0 - smoothstep(0.004, 0.02, clFpx));     // R2: scratches catch the light only up close
          // 4. joints bevel (V-groove): the walls tilt towards the gap
          float clJs = clJl > 0.0 && clFpx < 0.02 ? (clEv < clEh * 0.0 + clJw * 1.5 ? (clFx > 0.5 ? -1.0 : 1.0) * 0.7 * clJv : 0.0) : 0.0;
          clWs += clJs;
          vec3 clNw = normalize(clNg - clT * clWs - clB * clWv);
          normal = normalize((viewMatrix * vec4(clNw, 0.0)).xyz);
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 clNwN = inverseTransformDirection(normal, viewMatrix); vec3 clLamp = normalize(vec3(clN2.x, -0.9, clN2.y));       // night: plaza lamps below and outside light the skin from underneath, so the relief catches them (no flat glow)
          float clUp = 0.12 + 1.35 * max(dot(clNwN, clLamp), 0.0) * (1.0 - smoothstep(8.0, 28.0, vClWorld.y));
          clUp *= 1.0 + uLedBoost * uNightLed * (1.0 - smoothstep(1.5, 18.0, vClWorld.y));
          totalEmissiveRadiance *= mix(1.0, clUp, uNight) * mix(vec3(1.0), mix(vec3(1.18, 1.0, 0.78), clLedColour(fract(clS0 / CL_PER)), uNightLed), uNight); }`);
  };
  material.customProgramCacheKey = () => `iacovone-alu-v10r3-${variant}${ownUV ? '-uv' : ''}`;
  material.needsUpdate = true; return material;
}

/** Roof P/Q: painted aluminium standing-seam / trapezoid ribs, blue-grey (photos 3, 5, 7, 9, 11: pale in the sun, steel-blue where it mirrors the sky). Same principle as the skin: panel/sheet lean in the normal,
    ribs as slope, sub-pixel ribs -> roughness. */
function applyRoofPhysical(material, variant) {
  const Q = variant === 'Q';
  Object.assign(material, { map: null, normalMap: null, roughnessMap: null, metalnessMap: null, roughness: 0.46, metalness: 0.40, envMapIntensity: 1.0 });
  material.color.set(0xc2ccd7); material.userData.cladding = variant;
  material.onBeforeCompile = shader => {
    const plan = CLAD.roofPlan, per = perimeter(plan), sheets = Math.round(per / CLAD.roofSheet);
    hookWorld(shader, { extra: `${GLSL_COMMON(`#define CL_PLAN ${vec3of(plan)}\n  #define CL_SHEETS ${sheets}.0\n  #define CL_SH ${(per / sheets).toFixed(4)}\n  #define CL_RIB ${(per / Math.round(per / 0.42)).toFixed(5)}`)}${GLSL_PHYS}` });
    shader.uniforms.uNight = CLAD_UNI.uNight;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float clOff; vec2 clN2;
        float clS = clContour(vClWorld.xz, CL_PLAN, clOff, clN2);
        float clFpx = length(dFdx(vClWorld)) + length(dFdy(vClWorld));
        float clSh = clS / CL_SH, clK = floor(clSh), clKk = mod(clK, CL_SHEETS), clFx = clSh - clK;
        float clH1a = clH1(clKk * 1.7 + 41.0), clH1b = clH1(clKk * 2.3 + 17.0), clH1c = clH1(clKk * 3.1 + 5.0);
        float clTone = (clH1a - 0.5) * 0.16 + (clVN2(vec2(clS * 0.08, clOff * 0.12)) - 0.5) * 0.05;
        diffuseColor.rgb *= 1.0 + clTone;
        float clJw = 0.12, clJh = max(clJw, clFpx * 0.8), clEd = min(clFx, 1.0 - clFx) * CL_SH, clJl = (1.0 - min(1.0, clEd / clJh)) * clJw / clJh;       // standing seam between sheets (a raised batten: dark + rough)
        float clTd = (-clOff + clH1b * 14.0) / 14.0, clTf = clTd - floor(clTd), clEt = min(clTf, 1.0 - clTf) * 14.0, clTl = (1.0 - min(1.0, clEt / max(0.03, clFpx * 0.8))) * 0.03 / max(0.03, clFpx * 0.8);   // staggered transverse lap
        diffuseColor.rgb *= 1.0 - 0.40 * clJl - 0.25 * clTl;
        float clRc = clS / CL_RIB;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float clAaRib = 1.0 - smoothstep(0.18, 0.5, clFpx / CL_RIB), clLost = 1.0 - clAaRib;
        float clR = roughnessFactor + (clH1c - 0.5) * 0.08 + (clJl + clTl) * 0.25;
        float clR4 = pow(clR, 4.0) + clLost * 0.22 * 0.22 * 0.5;
        roughnessFactor = clamp(pow(clR4, 0.25), 0.22, 0.9);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        vec3 clNg = inverseTransformDirection(nonPerturbedNormal, viewMatrix);
        vec3 clT = vec3(clN2.y, 0.0, -clN2.x); clT = normalize(clT - clNg * dot(clT, clNg));
        vec3 clB = normalize(cross(clNg, clT));
        float t = clRc - floor(clRc);
        // trapezoid rib: two flanks (+/-), a flat crest and a flat pan
        float flank = smoothstep(0.00, 0.10, t) * (1.0 - smoothstep(0.10, 0.22, t)) - smoothstep(0.50, 0.60, t) * (1.0 - smoothstep(0.60, 0.72, t));
        float clSl = flank * ${Q ? '0.62' : '0.52'} * clAaRib;
        float clLean = (clH1a - 0.5) * ${Q ? '0.05' : '0.035'} + (clFx - 0.5) * (clH1b - 0.5) * 0.04;
        vec2 clWp = vec2(clS * 0.09, clOff * 0.07) + clKk * 2.9; float clW0 = clVN2(clWp);
        float clWv = (clVN2(clWp + vec2(0.0, 0.1)) - clW0) / 0.1 * 0.014;
        vec3 clNw = normalize(clNg - clT * (clSl + clLean) - clB * clWv);
        normal = normalize((viewMatrix * vec4(clNw, 0.0)).xyz);
      }`);
  };
  material.customProgramCacheKey = () => `iacovone-roof-phys-v10r3-${variant}`;
  material.needsUpdate = true; return material;
}
