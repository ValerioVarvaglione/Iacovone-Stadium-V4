import * as THREE from 'three';

/*
 V10 environment pilot, ?env=v10 (off by default; the module is only imported in the dev server and in the LAN preview build, see scene-3d.js).
 Goal: reproduce what the private photos show (1, 3, 4, 5, 7, 9, 11; the video's teal/orange grading is NOT a colour source):
   light concrete / sand-cement plaza around the stadium, pale grey roads (not near-black asphalt), arid ochre-straw terrain with dry-scrub patches, sand strips,
   muted Mediterranean pines, warm low sun with cool sky fill, a sky reflection for the metal skin with warm (sun side) and cool (shade side) sides.
 EVERY colour below is ESTIMATED by eye from the photos (no colorimetric survey, no calibrated camera): they are tuning values.
 No geometry is added: ground materials get a world-space grade in the fragment shader (tint + low-frequency colour breakup) that keeps the existing texture detail
 (relative luminance of the albedo against the map mean). Night is untouched: the grade and the light changes fade out between tod 0.05 and 0.5, exactly where the day IBL fades.
*/
export const ENV_V10 = {
  // sRGB hex, ESTIMATED from photos
  plaza: '#c9c1b0', road: '#8b8c8e', walk: '#cdc7ba', parking: '#98989a', kerb: '#cfcabf', sand: '#d8c596',
  terrain: { ochre: '#a98a58', straw: '#c3a96f', soil: '#8b6d47', scrub: '#667242' },
  tree: '#9db18f',
  sun: { color: 0xffe0b4, intensity: 3.0, elevationDeg: 33 },
  hemi: { sky: 0xbdd2ee, ground: 0xb59b70, intensity: 0.32 },
  exposure: 1.0,
};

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
  varying vec3 vEnvW; uniform float uEnvW, uEnvKind, uEnvMapL, uEnvC0; uniform vec3 uEnvA, uEnvB, uEnvC, uEnvD;
  float evH(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }      // sin-free hash (cheaper on the large ground quads)
  float evN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(evH(i), evH(i + vec2(1.0, 0.0)), f.x), mix(evH(i + vec2(0.0, 1.0)), evH(i + vec2(1.0, 1.0)), f.x), f.y); }
  float evF(vec2 p){ return evN(p) * 0.65 + evN(p * 2.3 + 3.1) * 0.35; }`;
const GLSL_GRADE = `
  {
    vec2 w = vEnvW.xz; float f1 = evF(w * 0.0055), f2 = evF(w * 0.021 + 7.0), f3 = evN(w * 0.075 + 3.0);
    float luma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), dim = dot(diffuse, vec3(0.2126, 0.7152, 0.0722)) / uEnvC0;
    float rel = clamp(luma / max(dot(diffuse, vec3(0.2126, 0.7152, 0.0722)) * uEnvMapL, 1e-4), 0.5, 1.7);   // texture detail relative to the map mean, dimming from the context tint kept in 'dim'
    vec3 tint;
    if (uEnvKind > 3.5) {                                           // terrain: ochre <-> straw by wide noise, dry soil, patches of scrub
      tint = mix(uEnvA, uEnvB, smoothstep(0.30, 0.70, f1));
      tint = mix(tint, uEnvC, smoothstep(0.52, 0.80, f3) * 0.55);
      tint = mix(tint, uEnvD, smoothstep(0.58, 0.78, f2) * smoothstep(0.35, 0.6, f1) * 0.7);
      tint *= 0.90 + 0.20 * f2;
    } else {                                                        // paved / sand: light slow drift, warm stains, soot-grey patches
      tint = uEnvA * (0.93 + 0.14 * f1) * (0.96 + 0.08 * f3);
      tint = mix(tint, tint * vec3(0.90, 0.88, 0.85), smoothstep(0.60, 0.80, f2) * 0.6);
      if (uEnvKind < 1.5) {                                         // plaza: very faint slab joints every 6 m, derivative-faded (never aliases)
        vec2 g = abs(fract(w / 6.0 + 0.5) - 0.5) * 6.0, fw = max(fwidth(w), vec2(1e-4)); vec2 jh = max(vec2(0.04), fw), jl = (1.0 - min(vec2(1.0), g / jh)) * 0.04 / jh;
        tint *= 1.0 - 0.10 * max(jl.x, jl.y);
      }
    }
    diffuseColor.rgb = mix(diffuseColor.rgb, tint * pow(rel, 0.9) * dim, uEnvW);
  }`;

function gradeMaterial(material, spec, uniformsOut) {
  const hadMap = !!material.map, previous = material.onBeforeCompile, previousKey = material.customProgramCacheKey?.bind(material) ?? (() => '');
  const mapL = meanLuma(material.map) * (material.vertexColors ? 0.88 : 1), c0 = new THREE.Color().copy(material.color).getLuminance?.() ?? 1;
  const own = { uEnvW: { value: 0 }, uEnvKind: { value: spec.kind }, uEnvMapL: { value: hadMap ? mapL : 1 }, uEnvC0: { value: Math.max(0.05, material.color.r * 0.2126 + material.color.g * 0.7152 + material.color.b * 0.0722) },
    uEnvA: { value: new THREE.Color(spec.tint) }, uEnvB: { value: new THREE.Color(ENV_V10.terrain.straw) }, uEnvC: { value: new THREE.Color(ENV_V10.terrain.scrub) }, uEnvD: { value: new THREE.Color(ENV_V10.terrain.soil) } };
  void c0; uniformsOut.push(own);
  material.onBeforeCompile = (shader, r) => {
    previous?.call(material, shader, r);
    Object.assign(shader.uniforms, own);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vEnvW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEnvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>${GLSL_PARS}`).replace('#include <color_fragment>', `#include <color_fragment>${GLSL_GRADE}`);
  };
  material.customProgramCacheKey = () => `${previousKey()}+env-v10`;
  material.needsUpdate = true;
}

/**
 * @param ctx { THREE objects of the scene: scene, renderer, sun, hemi, sunOffset (mutable Vector3), refreshShadow() }
 * @returns { update(tod), dispose(), report }
 */
export function createEnvironmentV10({ scene, renderer, sun, hemi, sunOffset, refreshShadow }) {
  const uniforms = [], graded = new Set(), trees = new Set();
  scene.traverse(object => {
    if (!object.isMesh) return;
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      const spec = GROUND[material?.name];
      if (spec && !graded.has(material)) { graded.add(material); gradeMaterial(material, spec, uniforms); }
      if (material?.vertexColors && !spec && /tree|crown/i.test(object.name)) trees.add(material);
    }
  });
  for (const material of trees) { material.color.set(ENV_V10.tree); material.needsUpdate = true; }

  // sun: lower, warmer; keep the azimuth of the V9 sun (south-west) so the hero composition and the sign side do not change
  const original = { offset: sunOffset.clone(), sunColor: sun.color.clone(), hemiSky: hemi.color.clone(), hemiGround: hemi.groundColor.clone() };
  const horizontal = Math.hypot(original.offset.x, original.offset.z), length = original.offset.length(), el = THREE.MathUtils.degToRad(ENV_V10.sun.elevationDeg);
  sunOffset.set(original.offset.x / horizontal * length * Math.cos(el), length * Math.sin(el), original.offset.z / horizontal * length * Math.cos(el)); refreshShadow();
  const dir = sunOffset.clone().normalize(), env = bakeSkyEnv(renderer, dir), warm = new THREE.Color(ENV_V10.sun.color), skyC = new THREE.Color(ENV_V10.hemi.sky), groundC = new THREE.Color(ENV_V10.hemi.ground);
  const baseSunI = 2.8, baseHemiI = 0.3;
  let last = -1;
  /** Called at the end of applyTod(): blends the day-only changes by w = 1 at tod <= 0.05 ... 0 at tod >= 0.5 (no change at night, no pop at the IBL swap at tod 0.5). */
  function update(tod) {
    const w = 1 - THREE.MathUtils.smoothstep(tod, 0.05, 0.5);
    for (const u of uniforms) u.uEnvW.value = w;
    if (w > 0) {
      sun.color.copy(original.sunColor).lerp(warm, w); sun.intensity *= THREE.MathUtils.lerp(1, ENV_V10.sun.intensity / baseSunI, w);
      hemi.color.lerp(skyC, w); hemi.groundColor.lerp(groundC, w); hemi.intensity *= THREE.MathUtils.lerp(1, ENV_V10.hemi.intensity / baseHemiI, w);
      renderer.toneMappingExposure *= THREE.MathUtils.lerp(1, ENV_V10.exposure, w);
      if (tod <= 0.5) scene.environment = env;                     // same swap point as the day/night IBL swap of applyTod: no extra pop
    } else sun.color.copy(original.sunColor);
    last = tod;
  }
  return { update, uniforms, env, sunDirection: dir, report: { graded: [...graded].map(m => m.name), trees: trees.size, sunElevationDeg: ENV_V10.sun.elevationDeg } };
}
