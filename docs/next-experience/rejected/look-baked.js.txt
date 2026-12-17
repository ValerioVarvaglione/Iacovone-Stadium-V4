// NX-2 · Look B "Baked terraces": the Cycles bake (outputs/v4-blender-source/stage21_nx2_bake_vertex.py) stores floodlight + sky light per vertex on terraces, mid concourse, roof underside and pitch.
// Anti-duplication contract: those meshes are rendered UNLIT (albedo × baked light), so no dynamic light, hemisphere, env map or emissive lift ever adds to the same surface twice.
// Dynamic lights keep serving what was NOT baked: seats, trusses, cladding, props.
// Encoding: vertex colour = sqrt(light / p99) (no banding in the dark); light = colour² · gain.
import * as THREE from 'three';
export const BAKED_OBJECTS = new Set(['ARCH_lower_rake', 'ARCH_upper_rake', 'ARCH_mid_concourse', 'V10I_roof_underside', 'PITCH_base']);
export function applyBaked(model, { gain = 1.5, floor = 0.035 } = {}) {
  const cache = new Map(); let n = 0;
  model.root.traverse(o => {
    if (!o.isMesh || o.userData.nxBaked || !(BAKED_OBJECTS.has(o.name) || BAKED_OBJECTS.has(o.name.replace(/_\d+$/, '')))) return;
    if (!o.geometry.attributes.color) return;                                                  // not baked in this build
    const mats = [].concat(o.material).map(m => {
      let b = cache.get(m); if (b) return b;
      const uGain = { value: gain }, uFloor = { value: floor };
      b = new THREE.MeshBasicMaterial({ color: m.color, map: m.map ?? null, vertexColors: true, side: m.side, transparent: m.transparent, opacity: m.opacity, fog: true, toneMapped: true }); b.name = m.name + '_baked';
      b.onBeforeCompile = sh => { sh.uniforms.uGain = uGain; sh.uniforms.uFloor = uFloor;
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGain; uniform float uFloor;').replace('#include <color_fragment>', '#if defined(USE_COLOR)\n diffuseColor.rgb *= (vColor.rgb * vColor.rgb) * uGain + vec3(uFloor);\n#endif'); };
      b.customProgramCacheKey = () => 'nx-baked'; b.userData.uGain = uGain; cache.set(m, b); return b;
    });
    o.material = Array.isArray(o.material) ? mats : mats[0]; o.userData.nxBaked = true; n++;
  });
  return { meshes: n, setGain(v) { for (const b of cache.values()) b.userData.uGain.value = v; } };
}
