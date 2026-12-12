import * as THREE from 'three';
import { config } from './release-config.js';

/*
 V10 R2 atmosphere (ML). Experimental sky / horizon variants, dev server / LAN preview only (imported by lighting-v10.js, which is itself imported dynamically by environment-v10.js),
 selected with  ?env=v10&sky=A|B|C  . Never the default. Diagnosis and numbers: docs/v10/r2/ATMOSFERA.md.

 Why this exists (isolation captures in docs/v10/r2/atmosphere/iso/): the "sandstorm" is not one thing.
   1. the day dome horizon is a cream/beige (#d9d3c8 x 1.15) that stays flat up to ~25 degrees of elevation before turning blue (lighting-v10 `low` preset: hor->mid in 8 degrees, mid is already pale);
   2. the same cream sky is baked into the IBL, so every surface (ochre terrain, plaster, skin) is lit by a beige hemisphere (c07-env-off: terrain turns saturated brown);
   3. fog = exp(-(0.00104 d)^3) in the same cream, plus two hard-coded fades in scene-3d.js (ground 420..900 m -> 100 % fog, backdrop 300..800 m x0.78) that close the world at 900 m
      (the terrain is a finite 1.8 km square): the horizon is a crisp line between ochre ground and a cream wall, with no atmospheric perspective over the real distances (km);
   4. fog.color is the RAW linear colour while the dome goes through NeutralToneMapping (which subtracts 0.04 and compresses) -> the fogged ground is brighter than the dome at the horizon
      by 0.04 linear (visible rim) by day, and at night (dark colours are crushed by Neutral: 0.02 -> 0.0025) the fog is ~8x brighter than the dome: that is the blue band.
 What the variants do (all: fog colour == tone-mapped dome horizon colour, exactly; a far ground that continues to 14 km; fog that closes at ~4-6 km; the two hard fades neutralised):
   A  the photographic HDRI (Poly Haven, CC0, already shipped for V9) for dome AND IBL, fog colour taken from the HDRI's own horizon, minimal haze;
   B  procedural dome with a continuous exponential gradient (no plateau, no band), pale-blue horizon, soft high cirrus; same function baked into the IBL;
   C  B + a distant, simplified, low-contrast skyline (3 layers with aerial perspective, bases dissolving into the haze) and a skyline term in the IBL.
 Every colour is ESTIMATED by eye from photos 1, 3, 5, 9, 11, 12 (neutral-blue pale horizon, no cream, no orange); no photo is a texture.
*/

export function skyVariantFromQuery(search = location.search) {
  const v = config(search).sky;   // R3: release default (B) + overrides allowed by the build, see release-config.js
  return v && ['A', 'B', 'C'].includes(v.toUpperCase()) ? v.toUpperCase() : null;
}

/** Khronos PBR Neutral tone mapping on the CPU (same as three's NeutralToneMapping, exposure applied first): what the dome renders for a given linear colour. */
export function neutralTone(color, exposure, out = new THREE.Color()) {
  out.copy(color).multiplyScalar(exposure);
  const x = Math.min(out.r, out.g, out.b), off = x < 0.08 ? x - 6.25 * x * x : 0.04;
  out.r -= off; out.g -= off; out.b -= off;
  const peak = Math.max(out.r, out.g, out.b), start = 0.76;
  if (peak < start) return out;
  const d = 1 - start, np = 1 - d * d / (peak + d - start);
  out.multiplyScalar(np / peak);
  const g = 1 - 1 / (0.15 * (peak - np) + 1);
  out.r += (np - out.r) * g; out.g += (np - out.g) * g; out.b += (np - out.b) * g;
  return out;
}

/** Day look per variant. Sun and hemisphere are the same for all three so the comparison is about the sky only. */
export const ATM_PRESETS = {
  common: { sunEl: 40, sunColor: '#fff2e0', sunI: 3.3, hemi: { sky: '#bcd0e8', ground: '#a89a7c', i: 0.12 }, envI: 1.0, exposure: 1.0, shadow: true, ground: '#a99d84', groundGain: 0.50 },
  A: { label: 'A · HDRI naturale, foschia minima', fogDensity: 0.00045, fogPower: 1.6, hdri: true, skyGain: 1.18, hazeCool: '#a9bccf', hazeCoolMix: 0.62 },
  B: { label: 'B · procedurale, gradiente continuo', fogDensity: 0.00060, fogPower: 1.6, zenith: '#5683c0', mid: '#93b1d7', horizon: '#c9d6e3', zenithGain: 1.0, midGain: 1.0, horizonGain: 1.0, glowColor: '#ffe6c2', glow: 0.55, cloud: 0.55, skyline: 0 },
  C: { label: 'C · procedurale + skyline lontano', fogDensity: 0.00060, fogPower: 1.6, zenith: '#5683c0', mid: '#93b1d7', horizon: '#c9d6e3', zenithGain: 1.0, midGain: 1.0, horizonGain: 1.0, glowColor: '#ffe6c2', glow: 0.55, cloud: 0.45, skyline: 1 },
};

const NOISE = /* glsl */`
  float aH(float n){ return fract(sin(n * 91.3458 + 7.13) * 47453.5453); }
  float aH2(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float aN2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(aH2(i), aH2(i + vec2(1.0, 0.0)), f.x), mix(aH2(i + vec2(0.0, 1.0)), aH2(i + vec2(1.0, 1.0)), f.x), f.y); }`;

const SKY_PARS = /* glsl */`
  uniform vec3 uZen, uMid, uHor, uSunDir, uSunCol, uGroundCol, uDuskCol, uMoonDir; uniform float uGlow, uSkyline, uBake, uDisc, uCloud, uDusk, uMoon;
  varying vec3 vD;
  ${NOISE}
  vec3 atmSky(vec3 d){
    float h = d.y, hp = max(h, 0.0);
    float a1 = 1.0 - exp(-hp / 0.075), a2 = 1.0 - exp(-hp / 0.55);                  // continuous exponential layers: no plateau, no band
    vec3 c = mix(uHor, uMid, a1 * 0.92);
    c = mix(c, uZen, pow(a2, 1.25));
    float cs = max(dot(d, uSunDir), 0.0), low = 1.0 - smoothstep(0.0, 0.5, hp);
    c += uSunCol * uGlow * (pow(cs, 4.0) * 0.08 * low + pow(cs, 22.0) * 0.20 + pow(cs, 260.0) * 0.8);
    c += uDisc * smoothstep(0.99988, 0.99997, cs) * uSunCol * 10.0;
    if (uDusk > 0.0) { float az = max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(uSunDir.x, 0.0, uSunDir.z))), 0.0); c += uDuskCol * uDusk * (0.25 + 0.75 * pow(az, 3.0)) * exp(-hp / 0.10) * 0.55; }   // dusk: warm glow low on the sun side, only while tod crosses the transition
    if (uMoon > 0.0) { float cm = max(dot(d, uMoonDir), 0.0); c += vec3(0.80, 0.88, 1.0) * uMoon * (smoothstep(0.99975, 0.99992, cm) * 3.0 + pow(cm, 180.0) * 0.10); }
    if (uCloud > 0.0 && uBake < 0.5 && hp > 0.02) {                                    // high thin cirrus: low contrast streaks, fade to nothing at the horizon
      vec2 q = d.xz / (hp + 0.22);
      float n = aN2(q * vec2(2.4, 5.5)) * 0.55 + aN2(q * vec2(5.6, 12.0) + 3.1) * 0.3 + aN2(q * vec2(11.0, 22.0) + 7.7) * 0.15;
      float cl = smoothstep(0.50, 0.95, n) * smoothstep(0.02, 0.22, hp) * (1.0 - 0.5 * smoothstep(0.5, 1.0, hp));
      c = mix(c, mix(uHor, vec3(1.0), 0.55) * 1.02, cl * 0.13 * uCloud);
    }
    return c;
  }
  /* simplified distant skyline: three layers of blocky roof lines (cells ~0.4 deg), far -> near, each lighter / lower in contrast; bases dissolve in the haze */
  vec3 atmSkyline(vec3 d, vec3 sky){
    float h = d.y, az = atan(d.z, d.x), ew = fwidth(h) * 1.3 + 0.00035;
    vec3 c = sky;
    for (int i = 2; i >= 0; i--) {
      float fi = float(i), F = 120.0 + fi * 95.0 - 0.0;
      float cell = floor(az * F + fi * 17.0), r1 = aH(cell + fi * 31.0), r2 = aH(cell * 1.7 + 3.0 + fi), r3 = aH(cell * 0.37 + 9.0 + fi);
      // cluster mask: the city is not uniform (districts, gaps, open fields)
      float dist = aN2(vec2(az * (2.2 + fi * 0.7) + fi * 9.0, fi));
      float occ = step(0.20, r2) * smoothstep(0.30, 0.55, dist + 0.25 * r1);
      float tall = step(0.955, r3);
      float height = (0.0045 + 0.019 * pow(r1, 1.7) + tall * 0.024) * (1.0 - 0.26 * fi) * occ;
      float body = 1.0 - smoothstep(height - ew, height + ew, h);
      float base = smoothstep(-0.003, 0.006 + 0.004 * fi, h);
      float k = (fi < 0.5 ? 0.80 : (fi < 1.5 ? 0.58 : 0.30)) * uSkyline;
      vec3 sil = mix(uHor, uHor * vec3(0.66, 0.71, 0.80), k);
      sil = mix(sil, sil * vec3(1.06, 1.0, 0.94), smoothstep(0.1, 0.8, dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(uSunDir.x, 0.0, uSunDir.z)))) * 0.5);
      c = mix(c, sil, body * base);
    }
    return c;
  }
  vec3 atmGround(vec3 d, float cs){ float h = d.y; return uGroundCol * (0.62 + 0.38 * smoothstep(-0.9, -0.02, h)) * (0.85 + 0.30 * pow(cs, 1.5)); }`;
const SKY_VERT = 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const BAKE_FRAG = `${SKY_PARS}
  void main(){
    vec3 d = normalize(vD); vec3 c = atmSky(d);
    if (uSkyline > 0.0) c = atmSkyline(d, c);
    float cs = max(dot(d, uSunDir), 0.0);
    c = mix(c, atmGround(d, cs), smoothstep(0.0, -0.035, d.y));
    c = mix(c, vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), 0.16 + 0.34 * smoothstep(0.0, -0.035, d.y));  // R2: the ground bounce seen by the metal is a pale concrete/dust grey, not the ochre of the terrain (the olive-yellow cast on the skin shade side)
    //                    // the metal reflects a slightly more neutral sky than the dome shows (thin haze / cirrus average)
    gl_FragColor = vec4(c, 1.0);
  }`;
const DOME_FRAG = `${SKY_PARS}
  void main(){
    vec3 d = normalize(vD); float h = d.y;
    vec3 c = atmSky(d);
    if (uSkyline > 0.0) c = atmSkyline(d, c);
    c = mix(c, uHor, smoothstep(0.0, -0.02, h));                                       // at / below the horizon the dome IS the fog colour: ground and sky meet without a seam
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

function uniformsFor(p, sunDir, { bake = false, disc = 0 } = {}) {
  const lin = (hex, gain = 1) => new THREE.Color(hex).multiplyScalar(gain);
  const c = ATM_PRESETS.common;
  return {
    uZen: { value: lin(p.zenith, p.zenithGain) }, uMid: { value: lin(p.mid, p.midGain) }, uHor: { value: lin(p.horizon, p.horizonGain) },
    uSunDir: { value: sunDir.clone() }, uSunCol: { value: lin(p.glowColor) }, uGlow: { value: p.glow }, uGroundCol: { value: lin(c.ground, c.groundGain) },
    uSkyline: { value: p.skyline ?? 0 }, uBake: { value: bake ? 1 : 0 }, uDisc: { value: disc }, uCloud: { value: p.cloud ?? 0 },
    uDusk: { value: 0 }, uDuskCol: { value: new THREE.Color('#ff9560') }, uMoonDir: { value: new THREE.Vector3(90, 140, 60).normalize() }, uMoon: { value: 0 },
  };
}

/* ───────────── far ground: the terrain mesh is a finite 1.8 km square; the world continues (photos 1, 9, 11, 12: open dry land, then city, then sea/haze) ───────────── */
function createFarGround(renderer) {
  const size = 15000, hole = 640;
  const shape = new THREE.Shape([new THREE.Vector2(-size, -size), new THREE.Vector2(size, -size), new THREE.Vector2(size, size), new THREE.Vector2(-size, size)]);
  shape.holes.push(new THREE.Path([new THREE.Vector2(-hole, -hole), new THREE.Vector2(-hole, hole), new THREE.Vector2(hole, hole), new THREE.Vector2(hole, -hole)]));
  const geometry = new THREE.ShapeGeometry(shape); geometry.rotateX(-Math.PI / 2);
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, envMapIntensity: 0.6, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 });
  const own = { uFarA: { value: new THREE.Color('#a4916a') }, uFarB: { value: new THREE.Color('#ae9e78') }, uFarC: { value: new THREE.Color('#858a69') }, uFarU: { value: new THREE.Color('#8e8c84') }, uFarW: { value: 0 } };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, own);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFarW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFarW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vFarW; uniform vec3 uFarA, uFarB, uFarC, uFarU; uniform float uFarW;\n${NOISE}
      float aF(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 3; i++) { s += a * aN2(p); p = p * 2.03 + 11.7; a *= 0.5; } return s / 0.875; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 w = vFarW.xz; float big = aF(w * 0.00028), mid = aF(w * 0.0011 + 5.0);
          vec3 t = mix(uFarA, uFarB, smoothstep(0.30, 0.75, big) * 0.85);
          t = mix(t, uFarC, smoothstep(0.55, 0.80, mid * 0.6 + big * 0.4) * 0.35);       // olive patches of scrub / fields, low contrast
          float fp = max(fwidth(w.x), fwidth(w.y));                                    // metres per pixel: detail octaves fade out where they cannot be resolved (no shimmer)
          float d1 = aN2(w * 0.42) - 0.5, d2 = aN2(w * 0.11 + 3.0) - 0.5, d3 = aN2(w * 1.7 + 9.0) - 0.5;
          t *= 1.0 + d1 * 0.22 * (1.0 - smoothstep(0.6, 2.4, fp)) + d2 * 0.20 * (1.0 - smoothstep(2.5, 10.0, fp)) + d3 * 0.18 * (1.0 - smoothstep(0.15, 0.7, fp));
          float rr = length(w); t = mix(t, uFarU * (0.92 + 0.16 * mid), smoothstep(1300.0, 5500.0, rr) * 0.85);   // beyond ~1.5 km the land is the grey-beige city sprawl (photos 9, 11, 12), not dry field
          diffuseColor.rgb = t * (0.94 + 0.12 * mid); }`);
  };
  material.customProgramCacheKey = () => 'iacovone-far-ground-v10r2';
  const mesh = new THREE.Mesh(geometry, material); mesh.name = 'ATM_far_ground'; mesh.position.y = -0.3; mesh.frustumCulled = false; mesh.receiveShadow = false; mesh.castShadow = false; mesh.renderOrder = -5;
  return { mesh, uniforms: own, dispose() { geometry.dispose(); material.dispose(); } };
}

/** Neutralise two hard-coded fades in scene-3d.js (ground 420..900 m -> 100 % fog; backdrop 300..800 m x 0.78 -> fog) that closed the world at 900 m. Wraps whatever onBeforeCompile each material has, so it composes with environment-v10's grade. */
function retuneFades(scene) {
  const done = new Set(); let n = 0;
  scene.traverse(object => {
    if (!object.isMesh) return;
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (!material || done.has(material) || !material.fog || !material.isMeshStandardMaterial) continue;
      done.add(material);
      const previous = material.onBeforeCompile, previousKey = material.customProgramCacheKey?.bind(material) ?? (() => '');
      material.onBeforeCompile = (shader, r) => {
        previous?.call(material, shader, r);
        shader.fragmentShader = shader.fragmentShader
          .replace('smoothstep( 420.0, 900.0, vFogDepth )', 'smoothstep( 90000.0, 90001.0, vFogDepth )')
          .replace('smoothstep( 300.0, 800.0, vFogDepth ) * 0.78', 'smoothstep( 250.0, 900.0, vFogDepth ) * 0.22');
      };
      material.customProgramCacheKey = () => `${previousKey()}+atm`;
      material.needsUpdate = true; n++;
    }
  });
  return n;
}

/** night palette (linear via sRGB hex): near-black navy sky, no blue band, a faint warm town glow at the horizon (photo 10: the night sky is black-navy, the light is on the ground) */
export const ATM_NIGHT = { zenith: '#02040a', mid: '#040916', horizon: '#0a111f', glowColor: '#8fa6d0', glow: 0, ground: '#06080d', fogDensity: 0.00055 };

export function createAtmosphereV10({ variant, scene, renderer }) {
  const preset = { ...ATM_PRESETS.common, ...ATM_PRESETS[variant] };
  const azimuth = new THREE.Vector3(-120, 0, -90).normalize();        // same azimuth as the V6 sun: hero composition and sign side do not change
  const el = THREE.MathUtils.degToRad(preset.sunEl), sunDir = new THREE.Vector3(azimuth.x * Math.cos(el), Math.sin(el), azimuth.z * Math.cos(el));
  const far = createFarGround(renderer); far.mesh.visible = false;
  scene.add(far.mesh);
  let domeMaterial = null, env = null, fadesPatched = false;
  if (!preset.hdri) domeMaterial = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...uniformsFor(preset, sunDir, { disc: 1 }) }, vertexShader: SKY_VERT, fragmentShader: DOME_FRAG });
  function bakeEnv() {
    if (preset.hdri) return null;
    if (env) return env;
    const material = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: uniformsFor(preset, sunDir, { bake: true }), vertexShader: SKY_VERT, fragmentShader: BAKE_FRAG });
    const probe = new THREE.Scene(); probe.add(new THREE.Mesh(new THREE.SphereGeometry(500, 64, 32), material));
    const pmrem = new THREE.PMREMGenerator(renderer), target = pmrem.fromScene(probe, 0.0, 1, 1000); pmrem.dispose(); material.dispose();
    env = target.texture; return env;
  }
  const horizonLinear = () => (preset.hdri ? null : domeMaterial.uniforms.uHor.value);
  const dayCols = preset.hdri ? null : { zen: new THREE.Color(preset.zenith).multiplyScalar(preset.zenithGain), mid: new THREE.Color(preset.mid).multiplyScalar(preset.midGain), hor: new THREE.Color(preset.horizon).multiplyScalar(preset.horizonGain), gnd: new THREE.Color(preset.ground).multiplyScalar(preset.groundGain) };
  const nightCols = { zen: new THREE.Color(ATM_NIGHT.zenith), mid: new THREE.Color(ATM_NIGHT.mid), hor: new THREE.Color(ATM_NIGHT.horizon), gnd: new THREE.Color(ATM_NIGHT.ground) };
  /** called from lighting-v10 update(): s = night mix (smooth in tod, one continuous dome for the whole day: no material swap, no pop), w = day weight for lights. Also the far ground and the camera far plane. */
  function update(s, w, camera) {
    far.mesh.visible = true;
    if (!fadesPatched) { retuneFades(scene); fadesPatched = true; }
    const cam = camera ?? window.__iacovone?.camera;
    if (cam && cam.far < 16000) { cam.far = 16000; cam.updateProjectionMatrix(); }
    far.uniforms.uFarW.value = w;
    if (domeMaterial) {
      const u = domeMaterial.uniforms;
      u.uZen.value.copy(dayCols.zen).lerp(nightCols.zen, s); u.uMid.value.copy(dayCols.mid).lerp(nightCols.mid, s); u.uHor.value.copy(dayCols.hor).lerp(nightCols.hor, s); u.uGroundCol.value.copy(dayCols.gnd).lerp(nightCols.gnd, s);
      u.uGlow.value = preset.glow * (1 - s); u.uDisc.value = 1 - THREE.MathUtils.smoothstep(s, 0.0, 0.5);
      u.uCloud.value = (preset.cloud ?? 0) * (1 - THREE.MathUtils.smoothstep(s, 0.0, 0.7)); u.uSkyline.value = (preset.skyline ?? 0) * (1 - 0.35 * s);
      u.uDusk.value = Math.pow(Math.sin(Math.PI * s), 1.4); u.uMoon.value = THREE.MathUtils.smoothstep(s, 0.45, 0.95);
    }
  }
  function dispose() { scene.remove(far.mesh); far.dispose(); domeMaterial?.dispose(); env?.dispose(); }
  return { variant, preset, sunDir, domeMaterial, bakeEnv, update, dispose, horizonLinear, far, adoptFades: root => retuneFades(root) };      // R3 ASSET: adoptFades(root) = the same fade retune for a secondary GLB part that joins later
}
