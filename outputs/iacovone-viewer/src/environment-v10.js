import * as THREE from 'three';
import { config } from './release-config.js';
import { createLightingV10 } from './lighting-v10.js';
import { CLAD_UNI } from './cladding-v10.js';
import { createVegetationV10 } from './vegetation-v10.js';

/*
 V10 environment pilot, ?env=v10 (off by default; the module is only imported in the dev server and in the LAN preview build, see scene-3d.js).
 Cycle 3 (rev. 3): the sky / IBL / fog / sun / shadow redesign lives in lighting-v10.js (?lp=low|noon|overcast); this file keeps the GROUND grade and wires both together.
 Ground rev. 3: the "camouflage" of rev. 2 came from 4 flat colours mixed with smoothstep(f1,f2,f3) at 20-180 m wavelengths (hard-edged blobs). Now ONE dominant dry-straw/ochre tone per surface,
 low-contrast fractal drift (+-8 %) over 5 octaves from ~600 m down to ~0.3 m, the fine octaves faded by the pixel footprint (no shimmer), rare low-contrast scrub; paved kinds get slow
 +-4 % drift, 0.5 m grain and soft stains; plaza/road/walk get a faint contact darkening against the stadium footprint (analytic rounded-rectangle distance, a stand-in for the missing AO of the ground).
 EVERY colour is ESTIMATED by eye from the photos (1, 3, 4, 5, 7, 9, 11); the video's grading is NOT a source. Night is untouched: weights fade out between tod 0.05 and 0.5.
*/
export const ENV_V10 = {
  // sRGB hex, ESTIMATED from photos
  plaza: '#c5bfb2', road: '#86878a', walk: '#cbc6ba', parking: '#94959a', kerb: '#cdc8bd', sand: '#d3c392',
  terrain: { ochre: '#a38a62', straw: '#bba777', soil: '#8c7350', scrub: '#79744a' },
  tree: '#9db18f',
  sun: { color: 0xffe0b4, intensity: 3.0, elevationDeg: 33 },
  hemi: { sky: 0xbdd2ee, ground: 0xb59b70, intensity: 0.32 },
  exposure: 1.0,
};

const GROUND_SAMPLE = new WeakMap();
const GROUND = {          // glTF material name -> grading
  'M_Asphalt.001': { kind: 1, tint: ENV_V10.plaza },        // ENV_asphalt_forecourt: 246 x 192 m slab around the stadium
  URB_asphalt: { kind: 2, tint: ENV_V10.road },
  URB_walk: { kind: 3, tint: ENV_V10.walk },
  URB_parking: { kind: 2, tint: ENV_V10.parking },
  URB_curb: { kind: 3, tint: ENV_V10.kerb },
  URB_sand: { kind: 3, tint: ENV_V10.sand },
  URB_ground: { kind: 4, tint: ENV_V10.terrain.ochre },       // URB_terrain: 1.8 km square, vertex colours (cream) x grass tile
};

const SKY_VERT = 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const SKY_FRAG = /* glsl */`
  varying vec3 vD; uniform vec3 uSun;
  void main(){
    vec3 d = normalize(vD); float h = d.y;
    vec3 zenith = vec3(0.115, 0.235, 0.52), horizon = vec3(0.74, 0.80, 0.87), haze = vec3(0.58, 0.54, 0.47), nadir = vec3(0.34, 0.30, 0.24);
    vec3 col = mix(horizon, zenith, pow(smoothstep(0.0, 0.85, h), 0.6));
    col = mix(col, haze, smoothstep(0.0, -0.12, h));                       // ground seen from the facade: sunlit ochre/concrete bounce
    col = mix(col, nadir, smoothstep(-0.12, -0.7, h));
    vec3 sh = normalize(vec3(uSun.x, 0.0, uSun.z)); float az = max(dot(normalize(vec3(d.x, 0.0, d.z)), sh), 0.0);
    col = mix(col, vec3(1.0, 0.78, 0.55) * 0.95, pow(az, 3.0) * (1.0 - smoothstep(0.0, 0.55, max(h, 0.0))) * 0.55);   // warm horizon on the sun side
    float s = max(dot(d, uSun), 0.0);
    col += vec3(1.0, 0.80, 0.55) * (pow(s, 90.0) * 7.0 + pow(s, 8.0) * 0.55);   // clamped disc + aureole (PMREM blurs it into the warm lobe on the skin)
    gl_FragColor = vec4(col, 1.0);
  }`;
function bakeSkyEnv(renderer, sunDir) {
  const material = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uSun: { value: sunDir.clone() } }, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG });
  const probe = new THREE.Scene(); probe.add(new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), material));
  const pmrem = new THREE.PMREMGenerator(renderer), target = pmrem.fromScene(probe, 0.02, 1, 1000); pmrem.dispose(); material.dispose();
  return target.texture;
}

/** mean linear luminance of a texture image (8 x 8 downsample on a canvas); 1 if it cannot be read */
function meanLuma(texture) {
  const image = texture?.image; if (!image) return 1;
  try {
    const c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('2d'); g.drawImage(image, 0, 0, 8, 8); const d = g.getImageData(0, 0, 8, 8).data; let sum = 0;
    const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    for (let i = 0; i < d.length; i += 4) sum += 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
    return Math.max(0.02, sum / 64);
  } catch { return 1; }
}

const GLSL_PARS = `
  varying vec3 vEnvW; uniform float uEnvW, uEnvKind, uEnvMapL, uEnvC0, uEnvVC; uniform vec3 uEnvA, uEnvB, uEnvC, uEnvD; uniform vec4 uEnvVCRef, uEnvWin;
  float evH(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }      // sin-free hash
  float evN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(evH(i), evH(i + vec2(1.0, 0.0)), f.x), mix(evH(i + vec2(0.0, 1.0)), evH(i + vec2(1.0, 1.0)), f.x), f.y); }
  float evF(vec2 p){ float a = 0.5, s = 0.0; mat2 r = mat2(0.8, -0.6, 0.6, 0.8); for (int i = 0; i < 4; i++) { s += a * evN(p); p = r * p * 2.03 + 11.7; a *= 0.5; } return s / 0.9375; }
  float evRR(vec2 p, vec2 c, float r){ vec2 q = abs(p) - (c - r); return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }      // signed distance to the stadium footprint (rounded rectangle)`;
const GLSL_GRADE = `
  float evRg = 0.0;
  {
    vec2 w = vEnvW.xz; float fp = max(fwidth(w.x), fwidth(w.y));                           // metres per pixel
    float aFine = 1.0 - smoothstep(0.35, 1.1, fp), aMicro = 1.0 - smoothstep(0.08, 0.30, fp), aMed = 1.0 - smoothstep(2.0, 8.0, fp);
    float big = evF(w * 0.0017), mid = evF(w * 0.0085 + 5.0), med = 0.5, fine = 0.5, micro = 0.5, grain = 0.5;      // far pixels skip the octaves they cannot resolve (cost: the terrain covers most of the hero frame)
    if (aMed > 0.0) med = evF(w * 0.045 + 2.0);
    if (aFine > 0.0) { fine = evN(w * 1.7); grain = evN(w * 2.9 + 8.0); }
    if (aMicro > 0.0) micro = evN(w * 7.3 + 4.0);
    float luma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), dim = dot(diffuse, vec3(0.2126, 0.7152, 0.0722)) / uEnvC0;
    float rel = clamp(luma / max(dot(diffuse, vec3(0.2126, 0.7152, 0.0722)) * uEnvMapL, 1e-4), 0.55, 1.6);   // texture detail relative to the map mean
    vec3 tint;
    if (uEnvKind > 3.5) {                                                       // terrain: dry straw / ochre, soft drift, grass speckle, rare scrub
      tint = mix(uEnvA, uEnvB, smoothstep(0.25, 0.75, big) * 0.8);
      tint *= 0.93 + 0.14 * mid;
      tint = mix(tint, tint * vec3(1.06, 0.98, 0.88), smoothstep(0.45, 0.8, med) * 0.5 * aMed);
      tint *= 1.0 + ((fine - 0.5) * 0.20 * aFine + (micro - 0.5) * 0.18 * aMicro);
      tint = mix(tint, uEnvC, smoothstep(0.70, 0.86, mid * 0.6 + med * 0.4) * 0.30);   // dry scrub: sparse, low contrast
      tint = mix(tint, uEnvD, smoothstep(0.62, 0.80, mid * 0.5 + big * 0.5 + (med - 0.5) * 0.3) * 0.22);   // bare soil / tracks
      // R2 large-scale variation (photos 1, 9, 11, 12: dry grass in tan/straw, green patches where the ground holds water, pale dust/limestone, rust-brown cuts, dirt tracks). Amplitude fades out beyond ~350 m so the grade meets the far ring (atmosphere-v10) without a seam.
      float evPat = evF(w * 0.0036 + 31.0), evPat2 = evF(w * 0.0021 + 77.0);
      float evFar = smoothstep(350.0, 900.0, vFogDepth) * 0.9, evAmp = 1.0 - evFar;
      vec3 tv = tint;
      tv = mix(tv, vec3(0.43, 0.46, 0.27), smoothstep(0.50, 0.66, evPat) * 0.62);                  // sparse green-olive patches (dry grass that stayed green)
      tv = mix(tv, vec3(0.74, 0.67, 0.52), smoothstep(0.45, 0.85, evPat2) * 0.30);                 // pale dust / limestone clearings
      tv = mix(tv, vec3(0.46, 0.30, 0.19), smoothstep(0.56, 0.72, 1.0 - evPat2 * 0.6 - evPat * 0.4 + 0.15) * 0.34);   // rust-brown cut / burnt-earth drifts
      tint = mix(tint, tv, evAmp);
      evRg = (evPat - 0.5) * 0.22;
      diffuseColor.a *= 1.0 - smoothstep(0.76, 0.99, max(abs(w.x), abs(w.y)) / 900.0);      // R2: the 1.8 km terrain square dissolves over its last ~200 m onto the far ground ring (atmosphere-v10) instead of ending in a line                                                  // rougher/drier on the green + the tracks are smoother
    } else {                                                                      // paved / sand: slow drift, 0.5 m grain, soft stains
      tint = uEnvA * (0.96 + 0.08 * big) * (0.97 + 0.06 * mid);
      tint *= 1.0 + (grain - 0.5) * 0.06 * aFine + (micro - 0.5) * 0.05 * aMicro;
      tint = mix(tint, tint * vec3(0.90, 0.89, 0.87), smoothstep(0.55, 0.85, med) * 0.35 * aMed);
      if (uEnvKind < 1.5) {                                                       // plaza: very faint slab joints every 6 m, derivative-faded
        vec2 g = abs(fract(w / 6.0 + 0.5) - 0.5) * 6.0, fw = max(fwidth(w), vec2(1e-4)); vec2 jh = max(vec2(0.04), fw), jl = (1.0 - min(vec2(1.0), g / jh)) * 0.04 / jh;
        tint *= 1.0 - 0.10 * max(jl.x, jl.y);
      }
      float sd = evRR(w, vec2(96.3, 74.3), 23.7);
      tint *= 1.0 - 0.20 * exp(-max(sd, 0.0) / 3.5) - 0.10 * exp(-max(sd, 0.0) / 16.0);   // contact darkening against the skin / plinth (stand-in for ground AO)
    }
#ifdef USE_COLOR
    if (uEnvVC > 0.5) {                                                           // R2 (V10U_* sample meshes only): the vertex-colour CHROMA relative to the base chroma of that mesh survives the grade (gravel, soil, lime-wash, repair slabs...); the base hue stays the graded tone
      float vl = max(dot(vColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 1e-3);
      float ek = uEnvWin.y > uEnvWin.x ? smoothstep(0.0, 15.0, min(min(vEnvW.x - uEnvWin.x, uEnvWin.y - vEnvW.x), min(vEnvW.z - uEnvWin.z, uEnvWin.w - vEnvW.z))) : 1.0;      // the ground overlay fades into the untouched terrain over 15 m: so does the amplified contrast
      tint *= mix(vec3(1.0), pow(clamp((vColor.rgb / vl) / uEnvVCRef.xyz, vec3(0.5), vec3(1.9)), vec3(1.5)) * pow(clamp(vl / uEnvVCRef.w, 0.45, 1.8), 1.4), ek);      // contrast of the sample baked tones is deliberately amplified: the observed field is patchy (+-20 % at 5-30 m), the plain grade was not
    }
#endif
    diffuseColor.rgb = mix(diffuseColor.rgb, tint * pow(rel, 0.9) * dim, uEnvW);
  }`;

function gradeMaterial(material, spec, uniformsOut) {
  const hadMap = !!material.map, previous = material.onBeforeCompile, previousKey = material.customProgramCacheKey?.bind(material) ?? (() => '');
  const mapL = meanLuma(material.map) * (material.vertexColors ? 0.88 : 1), c0 = new THREE.Color().copy(material.color).getLuminance?.() ?? 1;
  if (spec.kind > 3.5) material.transparent = true;      // alpha feather at the terrain edge (see GLSL_GRADE)
  const own = { uEnvVC: { value: spec.vcRef ? 1 : 0 }, uEnvVCRef: { value: new THREE.Vector4(...(spec.vcRef ?? [1, 1, 1, 1])) }, uEnvWin: { value: new THREE.Vector4(...(spec.win ?? [0, 0, 0, 0])) }, uEnvW: { value: 0 }, uEnvKind: { value: spec.kind }, uEnvMapL: { value: hadMap ? mapL : 1 }, uEnvC0: { value: Math.max(0.05, material.color.r * 0.2126 + material.color.g * 0.7152 + material.color.b * 0.0722) },
    uEnvA: { value: new THREE.Color(spec.tint) }, uEnvB: { value: new THREE.Color(ENV_V10.terrain.straw) }, uEnvC: { value: new THREE.Color(ENV_V10.terrain.scrub) }, uEnvD: { value: new THREE.Color(ENV_V10.terrain.soil) } };
  void c0; uniformsOut.push(own);
  material.onBeforeCompile = (shader, r) => {
    previous?.call(material, shader, r);
    Object.assign(shader.uniforms, own);
    if (shader.vertexShader.includes('varying vec3 vEnvW')) return;      // R2: a private clone of an already graded material inherits the graded onBeforeCompile: patching twice redefined vEnvW (URB_ground) - the second spec only replaces the uniforms above
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vEnvW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEnvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>${GLSL_PARS}`).replace('#include <color_fragment>', `#include <color_fragment>${GLSL_GRADE}`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + evRg * uEnvW, 0.35, 1.0);');
  };
  material.customProgramCacheKey = () => `${previousKey()}+env-v10`;
  material.needsUpdate = true;
}

/**
 * @param ctx { scene, renderer, sun, hemi, sunOffset (mutable Vector3), refreshShadow() }
 * @returns { update(tod), dispose(), lighting, report }
 */
const chroma = c => { const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; return [c[0] / l, c[1] / l, c[2] / l]; };
/* base colours that stage21 baked as the "neutral" of each sample mesh (linear); deviations from them are what the vertex colours add */
const SAMPLE_BASE = { V10U_apron_pad: [0.94, 0.96, 0.97], V10U_apron_walk: [0.88, 0.90, 0.92], V10U_wall_front: [0.78, 0.74, 0.66] };
const WIN_THREE = [52, 150, 28, 148];      // sample window in three metres (Blender x 52..150, y -148..-28 -> z 28..148)
function meanOf(a) { const s = [0, 0, 0]; for (let i = 0; i < a.count; i++) { s[0] += a.getX(i); s[1] += a.getY(i); s[2] += a.getZ(i); } return s.map(v => v / a.count); }
export function createEnvironmentV10({ scene, renderer, sun, hemi, sunOffset, refreshShadow, deferVegetation = false }) {
  const uniforms = [], graded = new Set(), trees = new Set(), lifted = new WeakSet();
  const lighting = createLightingV10({ scene, renderer, sun, hemi, sunOffset, refreshShadow });
  /* R3 ASSET: the ground grade / tree tint / niche pass is a function of a ROOT: it runs on the core scene now and again, unchanged, on every secondary GLB part (ground, context) when it joins */
  const adopt = root => {
  root.traverse(object => {
    if (!object.isMesh) return;
    if (object.name.startsWith('V10U_') && !Array.isArray(object.material) && GROUND[object.material?.name]) {      // sample meshes: private material (clone keeps the shared patches) so the chroma pass only runs on them
      const shared = object.material, own = shared.clone(); own.onBeforeCompile = shared.onBeforeCompile; own.customProgramCacheKey = shared.customProgramCacheKey; own.name = shared.name;
      const base = object.name === 'V10U_ground_dry' ? meanOf(object.geometry.attributes.color) : SAMPLE_BASE[object.name];
      if (base) { object.material = own; GROUND_SAMPLE.set(own, { ...GROUND[shared.name], win: object.name === 'V10U_ground_dry' ? WIN_THREE : undefined, vcRef: [...chroma(base), 0.2126 * base[0] + 0.7152 * base[1] + 0.0722 * base[2]] }); }
    }
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      const spec = GROUND_SAMPLE.get(material) ?? GROUND[material?.name];
      if (spec && !graded.has(material)) { graded.add(material); gradeMaterial(material, spec, uniforms); }
      if (material?.vertexColors && !spec && /tree|crown/i.test(object.name)) trees.add(material);
    }
  });
  for (const material of trees) { material.color.set(ENV_V10.tree); material.needsUpdate = true; }
  // R2 material pass: the niche under the skin read as a black hole (dark recess + smoked glazing mirroring the dark ground bounce). Lift the recess albedo and make the glazing less of a mirror: structure and columns stay readable (photos 4, 5: dark, not black).
  const niche = new Set(); root.traverse(o => { if (!o.isMesh) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && /^(V10_dark_recess|M_DarkSteel|M_SmokedGlazing)/.test(m.name)) niche.add(m); });
  for (const m of niche) { if (lifted.has(m)) continue; lifted.add(m); if (/^V10_dark_recess/.test(m.name)) m.color.multiplyScalar(1.45); else { m.metalness = Math.min(m.metalness, 0.38); m.color.multiplyScalar(1.15); } m.needsUpdate = true; }
  };
  adopt(scene);
  // R2: contextual vegetation sample (instanced cards + LOD + impostor); created AFTER the traverse above so the V9 crown recolouring never touches it. ?veg=off disables it (A/B and measurements).
  const makeVegetation = () => (config().veg === 'off' ? null : createVegetationV10({ scene, renderer }));
  let vegetation = deferVegetation ? null : makeVegetation(); window.__vegV10 = vegetation;      // R3: deferVegetation -> startVegetation() once the secondary parts are in
  /** Called at the end of applyTod(): day-only changes blended by w = 1 at tod <= 0.05 ... 0 at tod >= 0.5 (no change at night, no pop at the IBL swap at tod 0.5). */
  function update(tod) {
    const w = 1 - THREE.MathUtils.smoothstep(tod, 0.05, 0.5);
    for (const u of uniforms) u.uEnvW.value = w;
    CLAD_UNI.uNight.value = THREE.MathUtils.smoothstep(tod, 0.35, 0.9);
    lighting.update(tod);
  }
  window.__lightV10 = lighting;      // dev handle: __lightV10.setPreset('noon'); then __iacovone.setTod(0)
  return { update, uniforms, lighting, adopt, startVegetation() { if (!vegetation) { vegetation = makeVegetation(); window.__vegV10 = vegetation; } return vegetation; }, dispose: () => { vegetation?.dispose(); lighting.dispose(); }, get vegetation() { return vegetation; }, report: { vegetation: vegetation?.report(), graded: [...graded].map(m => m.name), trees: trees.size, lighting: lighting.report } };
}
