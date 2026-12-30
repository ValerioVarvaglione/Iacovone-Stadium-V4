// NX · Looks of the venue: `night` ("floodlit match night", the default) and `day` (afternoon sun, lamps off). Night principles: few lights (1 hemisphere, 1 moon, 4 shadowless roof spots — positions reused from the R3 night kit, ESTIMATED from photo 8/10),
// emissive lamps + scoreboards feeding a SELECTIVE bloom (threshold on linear HDR, only emissives exceed it), a dark-navy dome with horizon glow, exponential fog toned to the horizon
// (not used to hide geometry: fog density is capped so that the stand silhouette stays readable at the hero distance), a procedural PMREM for metal reflections.
// Nothing here edits geometry. Every number is a look parameter, grouped in LOOKS. Switching look at runtime first puts every model material back as loaded, so no value leaks from one into the other.
import * as THREE from 'three';

export const LOOKS = {
  night: { exposure: 1.18, bloom: { strength: 0.55, radius: 0.55, threshold: 1.0 }, fogColor: 0x0f1d33, fogDensity: 0.0011, sky: { top: 0x03060f, mid: 0x07101f, horizon: 0x16243d, glow: 0x3a2a3a, glowAmount: 0.22, stars: 1 },
    hemi: { sky: 0x3b5a8e, ground: 0x1b2230, intensity: 1.35 }, key: { color: 0x8aa6ff, intensity: 0.85, dir: [90, 120, 60] }, spots: { color: 0xeaf1ff, intensity: 3600, angleDeg: 58, y: 27, at: [[62, 48], [-62, 48], [62, -48], [-62, -48]] }, env: 0.9, metalEnv: 2.4, roofEnv: 2.6, roofLift: 0.9, lamp: 5.5, display: 2.2, tunnel: 2.0, pitchGlow: 0.5,
    seats: { sky: 0x4a6aa3, ground: 0x1a1d27, key: 0xdfe9ff, keyDir: [0.25, 0.85, 0.35], sold: 0x2a2f3c, reserved: 0x5a43b0, blocked: 0x07080a, held: 0x4b3b1d, selected: 0xffc24a, hover: 0xaee6ff, steel: 0x2a2f38, exposure: 1.15, glow: 0.9 } },
  // afternoon sun from the south-east (ESTIMATED, not a sun survey): no spots, lamps off, clear sky with a darker ground below the horizon so that the silver cladding has something to reflect. No sun shadows.
  day: { exposure: 1.0, bloom: { strength: 0.22, radius: 0.4, threshold: 1.05 }, fogColor: 0xaebdcc, fogDensity: 0.00045, sky: { top: 0x2f66b8, mid: 0x6f9bd4, horizon: 0xbfd0e0, ground: 0x6f6a5c, glow: 0xffe2b8, glowAmount: 0.12, stars: 0 },
    hemi: { sky: 0xbdd4f5, ground: 0x8f8470, intensity: 1.2 }, key: { color: 0xffeed2, intensity: 2.6, dir: [-70, 95, 55] }, spots: null, env: 0.75, metalEnv: 1.0, roofEnv: 1.0, roofLift: 0, lamp: 0, display: 1.1, tunnel: 0.25, pitchGlow: 0,
    seats: { sky: 0xc4d8f5, ground: 0x8d826d, key: 0xfff0d8, keyDir: [-0.55, 0.75, 0.37], sold: 0x3a3f4c, reserved: 0x5a43b0, blocked: 0x14161a, held: 0x6b5129, selected: 0xffc24a, hover: 0x8fd8ff, steel: 0x7d848f, exposure: 1.0, glow: 0.18 } },   // by day a chosen seat must stay amber, not burn to white
};

/* what a look changes on a model material, remembered the first time the material is seen */
const LOADED = new WeakMap();
function asLoaded(materials) {
  for (const m of materials) {
    const o = LOADED.get(m);
    if (!o) { LOADED.set(m, { color: m.color?.clone(), emissive: m.emissive?.clone(), emissiveIntensity: m.emissiveIntensity, metalness: m.metalness, roughness: m.roughness, envMap: m.envMap, envMapIntensity: m.envMapIntensity, toneMapped: m.toneMapped }); continue; }
    for (const [k, v] of Object.entries(o)) { if (v === undefined) continue; if (v?.isColor) m[k].copy(v); else m[k] = v; }
  }
}

export function skyDome(look) {
  const geo = new THREE.SphereGeometry(1800, 32, 16), s = look.sky;
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color(s.top) }, mid: { value: new THREE.Color(s.mid) }, hor: { value: new THREE.Color(s.horizon) }, gnd: { value: new THREE.Color(s.ground ?? s.horizon) }, glow: { value: new THREE.Color(s.glow) }, glowAmt: { value: s.glowAmount }, stars: { value: s.stars ?? 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: `varying vec3 vP; uniform vec3 top; uniform vec3 mid; uniform vec3 hor; uniform vec3 gnd; uniform vec3 glow; uniform float glowAmt; uniform float stars;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      void main(){ float y = clamp(vP.y, -0.2, 1.0); vec3 c = mix(hor, mid, smoothstep(0.0, 0.18, y)); c = mix(c, top, smoothstep(0.12, 0.7, y)); c = mix(c, gnd, smoothstep(0.0, -0.06, vP.y));
        c += glow * glowAmt * exp(-abs(vP.y) * 9.0) * (0.6 + 0.4 * sin(atan(vP.z, vP.x) * 2.0 + 1.0));
        vec2 q = vec2(atan(vP.z, vP.x) * 900.0, vP.y * 900.0); vec2 g = floor(q); vec2 f = fract(q) - 0.5; float r = h(g); float st = step(0.9992, r) * smoothstep(0.1, 0.5, vP.y) * smoothstep(0.42, 0.0, length(f)); c += vec3(0.75, 0.82, 1.0) * st * stars * (0.35 + 0.65 * h(g + 7.0));
        gl_FragColor = vec4(c, 1.0); }` });
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'NX_SKY'; mesh.renderOrder = -10; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; return mesh;
}

/** Applies the look to an existing scene/model. Returns { lights, dome, dispose, setExposure }. */
export function applyLook({ scene, renderer, model, name = 'night', pmremSource = null, variant = 'nx1', onVariant = null }) {
  const L = LOOKS[name]; const objs = []; asLoaded(model.materials);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = L.exposure;
  scene.fog = new THREE.FogExp2(L.fogColor, L.fogDensity); scene.background = new THREE.Color(L.sky.horizon);
  const dome = skyDome(L); scene.add(dome); objs.push(dome);
  const hemi = new THREE.HemisphereLight(L.hemi.sky, L.hemi.ground, L.hemi.intensity); hemi.name = 'NX_hemi';
  const key = new THREE.DirectionalLight(L.key.color, L.key.intensity); key.position.set(...L.key.dir); key.name = 'NX_key';   // moon at night, sun by day
  const lights = [hemi, key]; scene.add(hemi, key);
  for (const [x, z] of L.spots?.at ?? []) { const s = new THREE.SpotLight(L.spots.color, L.spots.intensity, 190, THREE.MathUtils.degToRad(L.spots.angleDeg), 0.9, 2); s.position.set(x, L.spots.y, z); s.target.position.set(0, 0, 0); s.name = 'NX_spot'; scene.add(s, s.target); lights.push(s); }
  // procedural environment for metal/glass reflections: the sky dome itself, filtered once
  const pm = new THREE.PMREMGenerator(renderer); const envScene = new THREE.Scene(), envDome = skyDome(L); envScene.add(envDome); const rt = pm.fromScene(envScene, 0.0, 0.1, 3000); envDome.geometry.dispose(); envDome.material.dispose(); scene.environment = rt.texture; pm.dispose();
  scene.environmentIntensity = L.env;
  // emissives that must bloom
  for (const m of model.materials) {
    if (/projector_lens|floodlight_lamp/.test(m.name)) { m.emissiveIntensity = L.lamp; m.toneMapped = L.lamp === 0; }
    else if (/display_mat/.test(m.name)) m.emissiveIntensity = L.display;
    else if (/TUN_lamp/.test(m.name)) m.emissiveIntensity = L.tunnel;
    if (m.isMeshStandardMaterial && m.metalness > 0.5 && !/pitch|glass/i.test(m.name)) { m.envMap = scene.environment; m.envMapIntensity = L.metalEnv; m.roughness = Math.min(m.roughness, 0.82); }
    if (m.isMeshStandardMaterial && /Roof_metal|SatinSilver/.test(m.name)) { m.envMap = scene.environment; m.envMapIntensity = L.roofEnv; if (L.roofLift) { m.emissive.set(0x1a2640); m.emissiveIntensity = L.roofLift; } m.roughness = Math.max(m.roughness, 0.55); m.metalness = Math.max(m.metalness, 0.35); }
    if (m.isMeshStandardMaterial && /pitch/.test(m.name)) { m.emissive.set(0x0e2a12); m.emissiveIntensity = L.pitchGlow; }
  }
  if (variant !== 'nx1' && onVariant) onVariant({ scene, renderer, model, hemi, spots: lights.filter(l => l.isSpotLight) });
  return { look: L, lights, dome, setExposure: v => { renderer.toneMappingExposure = v; }, dispose() { objs.forEach(o => { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); }); lights.forEach(l => { l.removeFromParent(); l.dispose(); }); rt.dispose(); } };
}

/** Procedural stand-in for the future Cycles light bake (CPU, O(n), deterministic). Documented as such: replaced by the Blender lightmap in the production pipeline.
    Lower ring and front rows catch more pitch light, the upper ring is dimmer; a tiny per-seat hash removes the "row of clones" look. Range [0.35, 1.1]. */
export function bakeSeatLight(store) {
  const out = new Float32Array(store.count);
  for (let i = 0; i < store.count; i++) {
    const upper = store.tierName(i) === 'U', rows = upper ? 11 : 16, k = store.row[i] / rows;
    const h = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    out[i] = (upper ? 0.72 - 0.25 * k : 1.05 - 0.28 * k) * (0.96 + 0.08 * h);
  }
  return out;
}
