import * as THREE from 'three';
import { config } from './release-config.js';
import { skyVariantFromQuery, createAtmosphereV10, neutralTone, ATM_NIGHT } from './atmosphere-v10.js';
import { SKY_V9_CHUNK } from './sky.js';
import { nightR2FromQuery, createNightV10 } from './night-v10.js';

/*
 V10 lighting / atmosphere experiment (cycle 3). Loaded ONLY with ?env=v10 in the dev server / LAN build (see scene-3d.js + environment-v10.js); the default build never imports it.
 Why it exists (diagnosis in docs/v10/exp/MATERIAL_LIGHTING.md): the V9 chain feeds the metal with an environment that is almost uniformly bright (HDRI horizon + ground colours
 around 0.5-0.8 linear), so a silver skin has nothing dark to reflect and reads as white plastic; the exponential fog is a pale-blue constant; the dome has a finite edge; the sun shadow is a
 ~1.5 texel PCF.  This module replaces, for ?env=v10 only:
   * the visible dome and the IBL: ONE analytic sky function (gradient + warm sun aureole + haze band + sunlit ground bounce + a faint skyline ring) used for the dome AND baked to the PMREM,
     so what the metal reflects is what the viewer sees; low-sun preset = warm side / cool side, ground bounce darker than the sky, so curved aluminium gets large reflection gradients;
   * fog: neutral warm-grey haze (photos 1, 3, 5, 7, 11: the horizon is NOT blue) with a steeper-than-Exp2 falloff (clear in the first ~500 m, closed at ~1.3 km so the finite terrain edge dissolves);
   * sun colour / elevation / exposure per preset (?lp=low|noon|overcast), hemisphere light reduced (the IBL carries the ambient colour);
   * shadows: contact-hardening PCSS replaces the fixed PCF-soft tap pattern (optional, ?pcss=0 to disable).
 Every colour / value below is ESTIMATED by eye from the private photos (1, 3, 5, 7, 9, 11, 12): tuning values, not a colorimetric survey. Night keeps the V9 mechanics (IBL swap, floodlights).
*/
export const LIGHT_PRESETS = {
  // low warm sun: photos 1, 3, 5, 7 (sunlit skin ~ sRGB 200,178,150, shaded skin ~ 60-110 cool grey, sky neutral grey-blue, horizon pale warm grey)
  low: { label: 'sole basso caldo', sunEl: 21, sunColor: '#ffd3a0', sunI: 4.3, zenith: '#7d97bb', zenithGain: 0.85, mid: '#a9b7c9', midGain: 1.0, horizon: '#d9d3c8', horizonGain: 1.15,
    glowColor: '#ffb878', glow: 0.55, ground: '#b3aa96', groundGain: 0.50, skyline: 0.9, haze: '#d9d3c8', fogDensity: 0.00104, fogPower: 3.0, hemi: { sky: '#b9c6d6', ground: '#a58b66', i: 0.10 }, envI: 1.0, exposure: 1.08, shadow: true },
  noon: { label: 'mezzogiorno', sunEl: 63, sunColor: '#fff0dc', sunI: 3.1, zenith: '#5a86c4', zenithGain: 0.62, mid: '#8fb0d6', midGain: 0.80, horizon: '#d9dde0', horizonGain: 0.88,
    glowColor: '#ffe6c4', glow: 0.25, ground: '#b0a58a', groundGain: 0.42, skyline: 0.7, haze: '#d5d9db', fogDensity: 0.00105, fogPower: 3.0, hemi: { sky: '#c4d4e8', ground: '#b0a080', i: 0.10 }, envI: 1.0, exposure: 0.96, shadow: true },
  overcast: { label: 'cielo velato', sunEl: 45, sunColor: '#f2efe8', sunI: 0.35, zenith: '#a2adbb', zenithGain: 0.95, mid: '#b8bec6', midGain: 1.1, horizon: '#cdd0d2', horizonGain: 1.15,
    glowColor: '#f2eee6', glow: 0.10, ground: '#a09b90', groundGain: 0.42, skyline: 0.5, haze: '#c6c9cb', fogDensity: 0.00135, fogPower: 2.4, hemi: { sky: '#cdd3da', ground: '#9a9488', i: 0.12 }, envI: 1.0, exposure: 1.0, shadow: true },
};

/* shared sky function: dome and environment bake use it (uSkyline > 0 only in the bake: the visible dome has no ring) */
const SKY_PARS = /* glsl */`
  uniform vec3 uZen, uMid, uHor, uSunDir, uGlowCol, uGroundCol, uFogCol; uniform float uGlowK, uSkyline, uBelowFog, uDisc, uOver;
  varying vec3 vD;
  float skH(float x){ return fract(sin(x * 91.3458 + 7.13) * 47453.5453); }
  float skN(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(skH(i), skH(i + 1.0), f); }
  vec3 skyRad(vec3 d){
    float h = d.y, t = clamp(h, 0.0, 1.0);
    vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.14, t));
    c = mix(c, uZen, smoothstep(0.10, 0.95, t));
    float cs = max(dot(d, uSunDir), 0.0);
    float low = 1.0 - smoothstep(0.0, 0.45, t);                                       // the aureole lives in the lower sky
    c += uGlowCol * uGlowK * (pow(cs, 5.0) * 0.20 * low + pow(cs, 28.0) * 0.55 + pow(cs, 220.0) * 0.9);
    c += uDisc * smoothstep(0.99985, 0.99996, cs) * vec3(1.0, 0.9, 0.72) * 14.0;         // visible disc (dome only)
    float az = atan(d.z, d.x);
    if (uSkyline > 0.0) {                                                              // faint skyline / tree ring: horizontal structure for the metal to reflect
      float hh = 0.012 + 0.050 * (0.30 + 0.70 * pow(skN(az * 11.0) * 0.6 + skN(az * 37.0) * 0.4, 1.6)) * uSkyline;
      float ring = smoothstep(hh, hh - 0.012, h) * smoothstep(-0.06, 0.0, h);
      vec3 city = uGroundCol * (0.55 + 0.9 * pow(cs, 2.0)) * mix(vec3(1.0), vec3(1.05, 0.98, 0.9), cs);
      c = mix(c, city, ring * 0.85);
    }
    vec3 g = uGroundCol * (0.62 + 0.38 * smoothstep(-0.9, -0.02, h)) * (0.85 + 0.30 * pow(cs, 1.5));
    c = mix(c, mix(g, uFogCol, uBelowFog), smoothstep(0.0, -0.035, h));
    return c;
  }`;
const SKY_VERT = 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const BAKE_FRAG = `${SKY_PARS}\n void main(){ gl_FragColor = vec4(skyRad(normalize(vD)), 1.0); }`;
const DOME_FRAG = `${SKY_PARS}
  ${SKY_V9_CHUNK}
  uniform float uNight, uOp;
  void main(){
    vec3 d = normalize(vD); vec3 c = skyRad(d);
    if (uOver > 0.0) {                                                                // overcast: soft cloud mottling, darker toward the horizon bands
      float a = atan(d.z, d.x) * 3.0, e = d.y * 7.0; float n = skN(a * 2.0 + e * 1.3) * 0.5 + skN(a * 5.0 - e * 2.1 + 9.0) * 0.3 + skN(a * 11.0 + e * 4.0 + 3.0) * 0.2;
      c *= 1.0 + (n - 0.5) * 0.30 * smoothstep(0.0, 0.5, d.y);
    }
    if (uOp < 0.999) c = mix(v9Sky(d), c, uOp);                                       // R2: ONE dome shader for the whole cycle: the V9 dome (shared uniforms) takes over with the same weight as the rest of the day look. Was a material swap at w = 0.002 (tod ~ 0.49): -9 % luminance in one step (PERF_R2.md)
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

function skyUniforms(p, sunDir, { skyline = 0, disc = 0, fog = null } = {}) {
  const lin = (hex, gain = 1) => new THREE.Color(hex).multiplyScalar(gain);
  return {
    uZen: { value: lin(p.zenith, p.zenithGain) }, uMid: { value: lin(p.mid, p.midGain) }, uHor: { value: lin(p.horizon, p.horizonGain) }, uSunDir: { value: sunDir.clone() },
    uGlowCol: { value: lin(p.glowColor) }, uGlowK: { value: p.glow }, uGroundCol: { value: lin(p.ground, p.groundGain) }, uFogCol: { value: fog ?? lin(p.haze, p.horizonGain) },
    uBelowFog: { value: skyline > 0 ? 0 : 1 }, uSkyline: { value: skyline }, uDisc: { value: disc }, uOver: { value: p === LIGHT_PRESETS.overcast ? 1 : 0 },
  };
}

/** Steeper-than-Exp2 fog (global, only once this module runs): clear near, closed at the far edge of the terrain. exponent 3: (density * d)^3. */
function installFog(power = 3.0) {
  THREE.ShaderChunk.fog_fragment = `
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      float fogFactor = 1.0 - exp( - pow( fogDensity * vFogDepth, ${power.toFixed(2)} ) );
    #else
      float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
    #endif
    gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
  #endif`;
}

/** Contact-hardening soft shadow: blocker search + penumbra-sized PCF with a per-pixel rotated Poisson disc. shadowRadius carries K = tan(sun angular radius) * (far - near) / frustum width. */
function installPCSS() {
  const chunk = THREE.ShaderChunk.shadowmap_pars_fragment, from = chunk.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'), to = chunk.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )');
  if (from < 0 || to < 0) return false;
  const pcss = `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			{
				const int PCSS_N = 16;
				vec2 texel = 1.0 / shadowMapSize;
				float ign = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
				float rot = 6.2831853 * ign, cr = cos( rot ), sr = sin( rot );
				mat2 R = mat2( cr, sr, -sr, cr );
				float searchUv = max( shadowRadius * 0.12, 2.0 * texel.x ), blockerSum = 0.0, blockerN = 0.0;
				for ( int i = 0; i < PCSS_N; i ++ ) {
					float fi = float( i ) + 0.5, r = sqrt( fi / float( PCSS_N ) ), a = fi * 2.399963;
					vec2 o = R * ( vec2( cos( a ), sin( a ) ) * r ) * searchUv;
					float dep = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + o ) );
					if ( dep < shadowCoord.z - 0.0002 ) { blockerSum += dep; blockerN += 1.0; }
				}
				if ( blockerN < 0.5 ) shadow = 1.0;
				else {
					float avgB = blockerSum / blockerN;
					float pen = clamp( ( shadowCoord.z - avgB ) * shadowRadius, 1.2 * texel.x, 0.018 );
					float acc = 0.0;
					for ( int i = 0; i < PCSS_N; i ++ ) {
						float fi = float( i ) + 0.5, r = sqrt( fi / float( PCSS_N ) ), a = fi * 2.399963 + 1.7;
						vec2 o = R * ( vec2( cos( a ), sin( a ) ) * r ) * pen;
						acc += texture2DCompare( shadowMap, shadowCoord.xy + o, shadowCoord.z );
					}
					shadow = acc / float( PCSS_N );
				}
			}

		`;
  THREE.ShaderChunk.shadowmap_pars_fragment = chunk.slice(0, from) + pcss + chunk.slice(to);
  return true;
}

const V9_KEYS = ['uTop', 'uHorizon', 'uGround', 'uGlow', 'uGlowDir', 'uGlowPower', 'uGlowAmount', 'uTint', 'uTintDir', 'uTintAmount', 'uHaze', 'uDay', 'uTex', 'uT', 'uSkyGain'];
/** the V9 dome uniforms BY REFERENCE: sky.apply() / sky.useHDRI() in scene-3d.js keep driving them, the crossfade in DOME_FRAG reads them */
const v9Uniforms = material => Object.fromEntries(V9_KEYS.filter(k => material?.uniforms?.[k]).map(k => [k, material.uniforms[k]]));

export function createLightingV10({ scene, renderer, sun, hemi, sunOffset, refreshShadow }) {
  const query = config().params, name = LIGHT_PRESETS[query.get('lp')] ? query.get('lp') : 'low';
  /* R2: ?sky=A|B|C (atmosphere-v10.js) replaces the day sky / IBL / fog / far ground and uses its own sun + hemisphere preset; without it everything below is unchanged */
  const skyVariant = skyVariantFromQuery(), atm = skyVariant ? createAtmosphereV10({ variant: skyVariant, scene, renderer }) : null;
  let preset = atm ? { ...LIGHT_PRESETS.noon, ...atm.preset } : LIGHT_PRESETS[name], presetName = atm ? `sky${skyVariant}` : name;
  if (atm) LIGHT_PRESETS[presetName] = preset;
  const usePCSS = !['0', 'off'].includes(query.get('pcss')) && installPCSS();
  installFog(preset.fogPower);
  const dome = scene.getObjectByName('SKY_dome'), originalDomeMaterial = dome?.material;
  const domeMaterial = atm?.domeMaterial ?? new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...skyUniforms(preset, new THREE.Vector3(0, 1, 0), { disc: 1 }), uNight: { value: 0 }, uOp: { value: 1 }, ...v9Uniforms(originalDomeMaterial) }, vertexShader: SKY_VERT, fragmentShader: DOME_FRAG });
  const envCache = new Map();
  const azimuth = new THREE.Vector3(sunOffset.x, 0, sunOffset.z).normalize(), original = { offset: sunOffset.clone(), color: sun.color.clone(), hemiSky: hemi.color.clone(), hemiGround: hemi.groundColor.clone(), radius: sun.shadow.radius };
  const fogColor = new THREE.Color(), tmpTone = new THREE.Color(), tmpCool = new THREE.Color();

  function sunDirOf(p) { const el = THREE.MathUtils.degToRad(p.sunEl); return new THREE.Vector3(azimuth.x * Math.cos(el), Math.sin(el), azimuth.z * Math.cos(el)); }
  function bakeEnv(key) {
    if (atm && atm.bakeEnv) return atm.bakeEnv();
    if (envCache.has(key)) return envCache.get(key);
    const p = LIGHT_PRESETS[key], dir = sunDirOf(p);
    const material = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyUniforms(p, dir, { skyline: p.skyline }), vertexShader: SKY_VERT, fragmentShader: BAKE_FRAG });
    const probe = new THREE.Scene(); probe.add(new THREE.Mesh(new THREE.SphereGeometry(500, 64, 32), material));
    const pmrem = new THREE.PMREMGenerator(renderer), target = pmrem.fromScene(probe, 0.0, 1, 1000); pmrem.dispose(); material.dispose();
    envCache.set(key, target.texture); return target.texture;
  }
  function setPreset(key) { if (!LIGHT_PRESETS[key]) return false; presetName = key; preset = LIGHT_PRESETS[key]; installFog(preset.fogPower); return true; }

  let shadowK = 0;
  function updateShadowK() {                       // K in shadow-map units: uv-penumbra = K * (receiver depth - blocker depth); sun angular radius x ~3 (artistic: the real 0.27 deg is nearly hard)
    const cam = sun.shadow.camera, width = Math.max(1, cam.right - cam.left), span = cam.far - cam.near, tan = Math.tan(THREE.MathUtils.degToRad(0.27 * 3.0));
    shadowK = tan * span / width; sun.shadow.radius = usePCSS ? shadowK : original.radius;
  }
  const baseCamUpdate = sun.shadow.camera.updateProjectionMatrix.bind(sun.shadow.camera);
  sun.shadow.camera.updateProjectionMatrix = () => { baseCamUpdate(); updateShadowK(); };

  const state = { w: 0, tod: 0 };
  const night = nightR2FromQuery() ? createNightV10({ scene, renderer, sun, hemi }) : null;      // R2: ?night=r2 (night-v10.js): pitch spots instead of leaking point lights, lamps, lit windows, LED wash, darker moon/hemi/IBL
  const matchFog = !!(atm || night);                                                               // fog colour = tone-mapped dome horizon (see atmosphere-v10.js header, point 4)
  const v9fog = new THREE.Color(), rawFog = new THREE.Color(), dayEnvRef = { map: null };
  /** Called at the end of applyTod() (after V9 has written sun, hemi, exposure, fog, environment for this tod). Day look weight w = 1 at tod <= 0.05 ... 0 at tod >= 0.5 (same window as the V9 IBL fade). */
  function update(tod) {
    const w = 1 - THREE.MathUtils.smoothstep(tod, 0.05, 0.5), p = preset, s = THREE.MathUtils.smoothstep(tod, 0.08, 0.92); state.w = w; state.tod = tod;
    v9fog.copy(scene.fog.color);
    // sun direction follows the preset (azimuth of V9 kept so the hero composition and the sign side do not change)
    const el = THREE.MathUtils.degToRad(p.sunEl), len = original.offset.length(); const target = new THREE.Vector3(azimuth.x * Math.cos(el) * len, Math.sin(el) * len, azimuth.z * Math.cos(el) * len);
    if (sunOffset.distanceToSquared(target) > 1e-4) { sunOffset.copy(target); refreshShadow(); }
    updateShadowK();
    const dir = sunDirOf(p);
    if (!atm) domeMaterial.uniforms.uSunDir.value.copy(dir);
    if (dome) dome.material = atm ? (atm.preset.hdri ? originalDomeMaterial : domeMaterial) : domeMaterial;
    if (!atm) domeMaterial.uniforms.uOp.value = w;
    const day = LIGHT_PRESETS[presetName];
    if (atm) { atm.update(s, w); domeMaterial.uniforms.uSunDir?.value.copy(dir); }
    if (w > 0) {
      if (!atm) for (const [k, v] of Object.entries(skyUniforms(day, dir, { disc: 1 }))) if (domeMaterial.uniforms[k]) domeMaterial.uniforms[k].value.copy?.(v.value) ?? (domeMaterial.uniforms[k].value = v.value);
      sun.color.copy(original.color).lerp(new THREE.Color(day.sunColor), w); sun.intensity *= THREE.MathUtils.lerp(1, day.sunI / 2.8, w);
      hemi.color.lerp(new THREE.Color(day.hemi.sky), w); hemi.groundColor.lerp(new THREE.Color(day.hemi.ground), w); hemi.intensity *= THREE.MathUtils.lerp(1, day.hemi.i / 0.3, w);
      renderer.toneMappingExposure *= THREE.MathUtils.lerp(1, day.exposure, w);
      if (!atm) { fogColor.set(day.haze).multiplyScalar(day.horizonGain); domeMaterial.uniforms.uFogCol.value.copy(fogColor); }
      if (!matchFog) { scene.fog.color.lerp(fogColor, w); scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, day.fogDensity, w); }
      if (!matchFog && tod <= 0.5) { scene.environment = bakeEnv(presetName); scene.environmentIntensity = THREE.MathUtils.lerp(day.envI, 0.04, THREE.MathUtils.smoothstep(tod, 0.1, 0.5)); }
    } else sun.color.copy(original.color);
    if (matchFog) {
      // fog colour = tone-mapped colour of the dome at the horizon (the fog uniform is display-referred; the dome goes through NeutralToneMapping, which subtracts 0.04 and crushes darks)
      if (atm && !atm.preset.hdri) rawFog.copy(atm.horizonLinear());
      else if (atm) {                                                  // A: the HDRI horizon is warm (low sun in the panorama): cool it toward a neutral pale blue and give the SAME colour to the dome below the horizon
        const u = originalDomeMaterial.uniforms; rawFog.copy(v9fog).lerp(tmpCool.set(atm.preset.hazeCool), atm.preset.hazeCoolMix * w); u.uHaze.value.copy(rawFog); u.uSkyGain.value = THREE.MathUtils.lerp(0.95, atm.preset.skyGain, w);
      } else rawFog.copy(v9fog).lerp(fogColor.set(day.haze).multiplyScalar(day.horizonGain), w);
      scene.fog.color.copy(neutralTone(rawFog, renderer.toneMappingExposure, tmpTone));
      scene.fog.density = atm ? THREE.MathUtils.lerp(day.fogDensity, ATM_NIGHT.fogDensity, s) : THREE.MathUtils.lerp(day.fogDensity, 0.00045, s);
      // one environment map for the whole cycle (no day/night swap = no pop); it fades to a faint residue at night: the night sky is near-black, the light is on the ground
      if (atm?.preset.hdri && tod <= 0.5 && scene.environment) dayEnvRef.map = scene.environment;   // A: V9's HDRI PMREM, kept for the whole cycle
      const env = atm?.preset.hdri ? dayEnvRef.map : bakeEnv(presetName);
      if (env) scene.environment = env;
      scene.environmentIntensity = THREE.MathUtils.lerp(day.envI, night ? night.preset.envNight : 0.035, THREE.MathUtils.smoothstep(tod, 0.08, 0.9));
    }
    sun.castShadow = sun.castShadow && (day.shadow || w < 0.5);
    night?.update(tod, s);
  }
  function dispose() { atm?.dispose(); night?.dispose(); domeMaterial.dispose(); for (const t of envCache.values()) t.dispose(); if (dome) dome.material = originalDomeMaterial; }
  return { update, dispose, setPreset, presets: LIGHT_PRESETS, get preset() { return presetName; }, bakeEnv, atm, night, report: { preset: presetName, pcss: usePCSS, sky: skyVariant } };
}
