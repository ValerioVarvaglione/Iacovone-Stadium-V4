import * as THREE from 'three';
import { config } from './release-config.js';
import { SKY_PRESETS } from './sky.js';
import { CLAD_UNI } from './cladding-v10.js';

/*
 V10 R2 night kit (ML), ?env=v10&night=r2 (dev server / LAN preview only; imported by lighting-v10.js). Diagnosis: docs/v10/r2/NOTTE.md. Nothing here is the default.

 Defects reproduced on the published experimental configuration (isolation captures in docs/v10/r2/night/iso/):
   1. "one luminous patch in front of the stadium": the two pitch floodlights are shadowless PointLights at (0, 24, +-45), range 105 m: the light goes THROUGH the stand and the shell and paints the forecourt on its own side
      (n03-fieldlights-off removes the pool; it also darkens the stands). Fix: four SpotLights at the roof corners aimed at the pitch, cone + range chosen so that nothing outside the shell is inside the cone/range
      (the opposite exterior ground is > 125 m from every spot). Four lights instead of two, no shadow maps.
   2. everything outside is one flat blue wash: the moon (directional, 1.1) + hemisphere + the blue night IBL light every surface the same way. The moon is halved and neutralised, the hemisphere and the IBL fade to a residue,
      so the ground reads as dark asphalt/dry land with the light coming from the lamps (photo 10: black-navy sky, orange lamps, dark asphalt with warm pools).
   3. "blue band at the horizon": the V9 night dome horizon is #203556 (lighter than the zenith, ~10 deg wide) and the fog colour is the RAW linear value while the dome is tone-mapped (Neutral crushes darks:
      0.02 -> 0.0025): the fogged far ground is ~8x brighter than the dome. Fixed in lighting-v10.js (fog colour = tone-mapped horizon) + near-black navy dome here / in atmosphere-v10.js.
 What is added (all ESTIMATED from photo 10 [night exterior], photo 8 [night interior floodlights], day photos 1, 3, 4, 5, 7, 9, 11 for the layout; positions of lamps are NOT surveyed):
   - lamp pools: ~40 street lamps sampled on the OSM road mesh (min spacing 34 m, 40-300 m from the pitch centre) + 18 on the forecourt edge; each a warm sodium / neutral-LED pool (additive decal) and a glowing head. 3 draw calls.
   - lit windows: an attribute per window pane (hash of the pane centre) + emissive in the URB_glass material, ~28 % of the panes warm-lit. 0 extra draw calls.
   - LED wash on the skin (cladding-v10.js uNightLed): blue -> magenta -> red around the ring, strongest near the plinth, shaped by the panel relief.
   - concourse glazing: warm emissive (lit concourse) at the plinth.
*/

/** ?led=off|soft|event (ESTIMATED levels): photo 10 (one night, one photo) shows a saturated blue/cyan/magenta wash = 'event'; whether it is permanent is UNKNOWN, so the default is the intermediate 'soft' (a faint chroma on the warm glow) and 'off' is the plain warm-lamp skin. */
export const LED_LEVELS = { off: { on: 0, sat: 0.4, boost: 1.2 }, soft: { on: 1, sat: 0.40, boost: 1.2 }, event: { on: 1, sat: 0.85, boost: 2.4 } };
export const nightR2FromQuery = (search = location.search) => config(search).night === 'r2';
const ss = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp;

function radialTexture(size = 128, shape = 2.2) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const r = Math.hypot((x + 0.5) / size * 2 - 1, (y + 0.5) / size * 2 - 1), v = Math.max(0, 1 - r) ** shape, k = (y * size + x) * 4;
    img.data[k] = img.data[k + 1] = img.data[k + 2] = Math.round(255 * v); img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/** lamp positions: forecourt edge (a rectangle 246 x 192 m, OBSERVED in the model) + points sampled on the OSM asphalt mesh (road centre/edges), greedy with minimum spacing. STIMATED layout. */
function lampPositions(scene) {
  const rand = mulberry(20261212), out = [];
  const near = (x, z, d) => out.some(p => (p[0] - x) ** 2 + (p[1] - z) ** 2 < d * d);
  const hx = 127, hz = 100;                                                  // just outside the slab edge
  for (let x = -hx; x <= hx + 1; x += 42) { out.push([x, -hz], [x, hz]); }
  for (let z = -hz + 36; z <= hz - 30; z += 42) { out.push([-hx, z], [hx, z]); }
  const road = scene.getObjectByName('URB_ground_asphalt');
  if (road) {
    const p = road.geometry.attributes.position, cand = [];
    for (let i = 0; i < p.count; i += 3) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); if (r > 150 && r < 310) cand.push([x, z]); }
    for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
    for (const [x, z] of cand) { if (out.length >= 64) break; if (Math.abs(x) < hx + 18 && Math.abs(z) < hz + 18) continue; if (!near(x, z, 36)) out.push([x, z]); }
  }
  return out;
}

function mergeGeo(a, b) {      // tiny non-indexed merge (no BufferGeometryUtils import)
  const out = new THREE.BufferGeometry(), na = a.index ? a.toNonIndexed() : a, nb = b.index ? b.toNonIndexed() : b;
  for (const k of ['position', 'normal', 'uv']) { const x = na.attributes[k].array, y = nb.attributes[k].array, c = new Float32Array(x.length + y.length); c.set(x); c.set(y, x.length); out.setAttribute(k, new THREE.BufferAttribute(c, na.attributes[k].itemSize)); }
  return out;
}
export function createNightV10({ scene, renderer, sun, hemi }) {
  const LED = LED_LEVELS[config().led] ?? LED_LEVELS.soft;
  const preset = { envNight: 0.08 }, report = { windows: 0, glassMeshes: 0, skipped: 0, lamps: 0, spots: 0 };
  // V9 night dome (used by variant A and by night=r2 alone): near-black navy, no light-blue horizon band
  Object.assign(SKY_PRESETS.night, { top: 0x02040a, horizon: 0x0a1120, ground: 0x04070c, glow: 0x1d2c4a, glowAmount: 0.10, tint: 0x4a3322, tintAmount: 0.10 });

  // 1. pitch floodlights: remove the two shadowless point lights that leak through the shell, add four roof-corner spots aimed at the pitch
  const leaking = []; scene.traverse(o => { if (o.isPointLight && o.distance === 105) leaking.push(o); });
  for (const l of leaking) l.parent?.remove(l);
  const spots = [];
  for (const [x, z] of [[62, 48], [-62, 48], [62, -48], [-62, -48]]) {
    const l = new THREE.SpotLight(0xe6efff, 0, 180, THREE.MathUtils.degToRad(58), 0.9, 1.0); l.position.set(x, 27, z); l.target.position.set(0, 0, 0); l.name = 'NIGHT_pitch_spot';
    scene.add(l, l.target); spots.push(l);
  }
  report.spots = spots.length;
  let moon = null; scene.traverse(o => { if (o.isDirectionalLight && Math.abs(o.position.x - 90) < 1 && Math.abs(o.position.z - 60) < 1) moon = o; });

  // 2. lit windows: one hash per window pane (the panes are 24-vertex boxes, 1.2 x 1.4 m) -> attribute; emissive in the URB_glass material
  const winU = { uNightWin: { value: 0 } };
  const litWindows = root => {        // R3 ASSET: a function of a ROOT: runs on the core scene and again on every secondary GLB part (the glass of the buildings arrives with the context part)
  const glass = new Set();
  root.traverse(o => {
    if (!o.isMesh || o.material?.name !== 'URB_glass') return;
    const g = o.geometry, pos = g.attributes.position; if (pos.count % 24 || g.attributes.aWin) { report.skipped++; return; }
    const a = new Float32Array(pos.count); report.glassMeshes++;
    for (let i = 0; i < pos.count; i += 24) {
      let cx = 0, cy = 0, cz = 0; for (let k = 0; k < 24; k++) { cx += pos.getX(i + k); cy += pos.getY(i + k); cz += pos.getZ(i + k); }
      const h = Math.abs(Math.sin((cx / 24) * 12.9898 + (cy / 24) * 78.233 + (cz / 24) * 37.719) * 43758.5453) % 1;
      a.fill(h, i, i + 24); report.windows++;
    }
    g.setAttribute('aWin', new THREE.BufferAttribute(a, 1)); glass.add(o.material);
  });
  for (const m of glass) {
    const previous = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m) ?? (() => '');
    m.onBeforeCompile = (shader, r) => {
      previous?.call(m, shader, r); Object.assign(shader.uniforms, winU);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float aWin; varying float vWin;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWin = aWin;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWin; uniform float uNightWin;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          { float lit = step(0.72, vWin), tone = fract(vWin * 37.0);
            vec3 warm = mix(vec3(1.0, 0.62, 0.30), vec3(1.0, 0.86, 0.60), tone), cool = vec3(0.70, 0.82, 1.0);
            totalEmissiveRadiance += lit * mix(warm, cool, step(0.9, tone) * 0.8) * (0.55 + 0.9 * fract(vWin * 91.0)) * 1.6 * uNightWin; }`);
    };
    m.customProgramCacheKey = () => `${key()}+win-v10r2`; m.needsUpdate = true;
  }
  };
  litWindows(scene);

  // 3. street lamps: additive ground pools + glowing heads
  const lamps = lampPositions(scene); report.lamps = lamps.length;
  const poolTex = radialTexture(128, 2.0), glowTex = radialTexture(64, 3.0);
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, opacity: 0 });
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), poolMat, lamps.length);
  const m4 = new THREE.Matrix4(), col = new THREE.Color(), rnd = mulberry(77);
  lamps.forEach(([x, z], i) => {
    const R = 12 + rnd() * 4; m4.compose(new THREE.Vector3(x, 0.12, z), new THREE.Quaternion(), new THREE.Vector3(R * 2, 1, R * 2)); pools.setMatrixAt(i, m4);
    pools.setColorAt(i, rnd() < 0.72 ? col.setRGB(1.0, 0.56, 0.24).multiplyScalar(0.42 + rnd() * 0.16) : col.setRGB(0.82, 0.88, 1.0).multiplyScalar(0.34));
  });
  pools.frustumCulled = false; pools.renderOrder = 3; pools.name = 'NIGHT_lamp_pools'; pools.visible = false; scene.add(pools);
  const headPos = new Float32Array(lamps.length * 3), headCol = new Float32Array(lamps.length * 3);
  lamps.forEach(([x, z], i) => { headPos.set([x, 8.6, z], i * 3); pools.getColorAt(i, col); headCol.set([col.r * 1.6, col.g * 1.6, col.b * 1.6], i * 3); });
  const headGeo = new THREE.BufferGeometry(); headGeo.setAttribute('position', new THREE.BufferAttribute(headPos, 3)); headGeo.setAttribute('color', new THREE.BufferAttribute(headCol, 3));
  const headMat = new THREE.PointsMaterial({ size: 3.4, sizeAttenuation: true, map: glowTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: true, opacity: 0 });
  const heads = new THREE.Points(headGeo, headMat); heads.frustumCulled = false; heads.renderOrder = 4; heads.name = 'NIGHT_lamp_heads'; heads.visible = false; scene.add(heads);

  // 3b. poles: one InstancedMesh of thin posts (visible by day as well) so the pools and heads are anchored; head = a small arm box
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.17, 8.6, 6).translate(0, 4.3, 0), armGeo = new THREE.BoxGeometry(0.2, 0.2, 1.8).translate(0, 8.55, 0.8);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x4a4e54, roughness: 0.7, metalness: 0.5 });
  const poles = new THREE.InstancedMesh(mergeGeo(poleGeo, armGeo), poleMat, lamps.length);
  { const q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    lamps.forEach(([x, z], i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-x, -z)); m4.compose(p.set(x, 0, z), q, one); poles.setMatrixAt(i, m4); }); }
  poles.name = 'NIGHT_lamp_poles'; poles.frustumCulled = false; poles.castShadow = false; poles.receiveShadow = false; scene.add(poles);

  // 4. concourse glazing (plinth): lit concourse behind the glass; LED wash on the skin
  const glazing = []; scene.traverse(o => { if (o.isMesh && /^FACADE_(dark_glazing|glass_reveal)/.test(o.name)) glazing.push(o); });
  const warm = new THREE.Color(0xffdcae);

  function update(tod, s) {
    const on = ss(tod, 0.30, 0.85);
    const T = window.__nightTune || {};      // dev tuning handle (window.__nightTune = { I, angle, dist, y, pen }), then __iacovone.setTod(tod)
    spots.forEach(l => { l.intensity = (T.I ?? 750) * on; l.angle = THREE.MathUtils.degToRad(T.angle ?? 58); l.distance = T.dist ?? 180; l.penumbra = T.pen ?? 0.9; l.target.position.set(0, T.y ?? 9, 0); l.target.updateMatrixWorld(); });
    if (moon) { moon.intensity *= 0.5; moon.color.set(0x9db4dc); }
    hemi.intensity *= lerp(1, 0.9, s);
    winU.uNightWin.value = ss(tod, 0.40, 0.90);
    poolMat.opacity = headMat.opacity = ss(tod, 0.35, 0.85); pools.visible = heads.visible = poolMat.opacity > 0.003;
    CLAD_UNI.uNightLed.value = ss(tod, 0.35, 0.90) * LED.on; CLAD_UNI.uLedSat.value = LED.sat; CLAD_UNI.uLedBoost.value = LED.boost;
    for (const o of glazing) { const m = o.material; if (!m?.emissive) continue; m.emissive.lerp(warm, on * 0.85); m.emissiveIntensity = lerp(m.emissiveIntensity, 0.26, on); }
  }
  function dispose() {
    for (const l of spots) { scene.remove(l, l.target); l.dispose?.(); }
    scene.remove(pools, heads, poles); poles.geometry.dispose(); poleMat.dispose(); pools.geometry.dispose(); poolMat.dispose(); headGeo.dispose(); headMat.dispose(); poolTex.dispose(); glowTex.dispose();
    CLAD_UNI.uNightLed.value = 0;
  }
  return { update, dispose, preset, report, spots, pools, heads, adopt: litWindows };
}
