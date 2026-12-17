// NX-2 · Look A "Cinematic steel" (fully dynamic, no baking). Original work, written from the project's own photo references (night interior photo, night facade photo): what the photos show and
// what this module reproduces with generic techniques —
//   · bright silver cladding that reflects the warm/cool floodlight glow and carries a blue→magenta LED wash on its lower band (procedural, in the material shader),
//   · roof trusses and roof underside read WHITE-GREY under the lamps (they are lit steel, not black silhouettes) → lifted albedo + soft emissive that rises near the lamp line,
//   · concrete terraces light grey, pitch saturated with mowing stripes, seats glossy and saturated,
//   · selective bloom only on emissives (threshold 1.0 on linear HDR).
// Nothing here touches geometry. Idempotent: materials are patched once (flag in userData), values are absolute.
import * as THREE from 'three';

const TRUSS = /truss_steel|truss_secondary|Truss_steel|V4_truss|floodlight_frame/, UNDER = /roof_underside/, CONC = /Concrete|V6_concrete|aisle_concrete|wall_concrete/, FACADE_SRC = 'FACADE_V10_skin';

function ledPatch(mat, u) {
  if (mat.userData.nxLed) { mat.userData.nxLed.uLed.value = u.intensity; return; }
  const uLed = { value: u.intensity }; mat.userData.nxLed = { uLed };
  mat.onBeforeCompile = shader => {
    shader.uniforms.uLed = uLed;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uLed;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float ang = atan(vWP.z, vWP.x); float wash = exp(-max(vWP.y - 1.5, 0.0) / 7.5);                // light wash rising from the ground, strongest low on the cladding
          float seg = 0.5 + 0.5 * sin(ang * 3.0 + 0.8); vec3 led = mix(vec3(0.10, 0.34, 1.0), vec3(0.95, 0.16, 0.78), seg * seg);
          float mod = 0.82 + 0.18 * sin(vWP.x * 1.9) * sin(vWP.z * 1.9 + vWP.y * 0.4);                          // faint panel rhythm so the wash is not a flat gradient
          totalEmissiveRadiance += led * wash * mod * uLed; }`);
  };
  mat.customProgramCacheKey = () => 'nx-led'; mat.needsUpdate = true;
}

/** Soffit of the second ring / mezzanine: concrete ribs + a row of linear luminaires (seen from rows 15–17 of the lower ring, ~40 % of the frame). Pattern is in world space, only on faces seen from below. */
function soffitPatch(mat) {
  if (mat.userData.nxSoffit) return; mat.userData.nxSoffit = true;
  mat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 wn = normalize(cross(dFdx(vWP), dFdy(vWP)));  float under = step(vWP.y, cameraPosition.y + 40.0) * step(0.55, abs(wn.y)) * step(cameraPosition.y, vWP.y + 0.05);
          float r = max(abs(vWP.x) / 1.45, abs(vWP.z)); float ang = atan(vWP.z, vWP.x);
          float arc = ang * r;                                                                                    // ≈ arc length along the ring (m)
          float bayA = abs(fract(arc / 1.8) - 0.5) * 2.0, bayR = abs(fract(r / 3.6) - 0.5) * 2.0;                  // radial beams every ~1.8 m, ring beams every ~3.6 m → concrete coffers
          float beam = max(smoothstep(0.74, 0.80, bayA), smoothstep(0.80, 0.86, bayR));
          float lamp = (1.0 - smoothstep(0.10, 0.22, bayR)) * (1.0 - smoothstep(0.35, 0.5, bayA)) * (1.0 - mod(floor(arc / 1.8), 2.0));   // one short luminaire at the centre of every other coffer, not a continuous stripe
          float glow = exp(-max(vWP.y - 9.0, 0.0) / 6.0);                                                          // brighter near the lower edge (lit by the pitch)
          diffuseColor.rgb *= (1.0 - 0.6 * beam * under) * (1.0 - 0.4 * under); totalEmissiveRadiance *= 1.0 - 0.7 * beam * under;
          totalEmissiveRadiance += under * (vec3(0.52, 0.68, 1.0) * 0.12 * glow + vec3(0.82, 0.9, 1.0) * 0.9 * lamp); }`);
  };
  mat.customProgramCacheKey = () => 'nx-soffit'; mat.needsUpdate = true;
}

export function enhanceCinematic({ scene, model, renderer, instances, p }) {
  for (const m of model.materials) {
    if (!m.isMeshStandardMaterial) continue;
    if (UNDER.test(m.name)) { m.color.set(0xd5dde9); m.metalness = 0.1; m.roughness = 0.5; m.emissive.set(0x9db4dc); m.emissiveIntensity = p.underside; }
    else if (TRUSS.test(m.name)) { m.color.set(0xd9dee6); m.metalness = Math.min(m.metalness, 0.3); m.roughness = Math.min(m.roughness, 0.55); m.emissive.set(0xa9bcdc); m.emissiveIntensity = p.truss; }
    else if (CONC.test(m.name)) { m.emissive.set(0x2a3650); m.emissiveIntensity = p.concrete; }
    else if (/pitch/.test(m.name) && !/line/.test(m.name)) { m.emissive.set(0x1f6d28); m.emissiveIntensity = p.pitch; }
    else if (/V51_Roof_metal|SatinSilver/.test(m.name)) { m.emissive.set(0x3a4f7a); m.emissiveIntensity = p.silver; m.envMapIntensity = p.silverEnv; }
  }
  for (const o of model.sets.facade) for (const m of [].concat(o.material)) if (m.isMeshStandardMaterial && /Roof_metal/.test(m.name)) ledPatch(m, { intensity: p.led });
  model.root.traverse(o => { if (o.isMesh && /^STRUCT_(mezzanine_slab|upper_stand_wedge)/.test(o.name) && !o.userData.nxSoffit) { o.userData.nxSoffit = true; o.material = [].concat(o.material).map(m => { const c = m.clone(); c.emissive.set(0x2a3650); c.emissiveIntensity = p.concrete; c.color.multiplyScalar(0.9); soffitPatch(c); return c; }); if (o.material.length === 1) o.material = o.material[0]; } });
  instances.setLook(p.seats);
}
export const CINEMATIC = {
  underside: 0.55, truss: 0.7, concrete: 0.55, pitch: 1.0, silver: 0.7, silverEnv: 3.4, led: 1.25,
  seats: { sky: 0x7d9bd4, ground: 0x2a2d3d, key: 0xffffff, exposure: 1.4 },
  look: { exposure: 1.24, bloom: { strength: 0.7 }, fogDensity: 0.0008, hemiIntensity: 1.9, spotIntensity: 5200 },
};
