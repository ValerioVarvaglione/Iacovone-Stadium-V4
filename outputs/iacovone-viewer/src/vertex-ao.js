/* V7 baked vertex ambient occlusion (Blender stage11_ao_vertex_v7.py → glTF COLOR_0, linear, R = AO).
   The glTF loader would multiply it into the albedo (a dirty-looking stain, fixed in daylight and night alike). Here it is used the way a lightmap is: it
   only attenuates the INDIRECT light (hemisphere / sky IBL / fill), plus a little of the direct light, so the contact darkening under overhangs, at the
   stand-to-wall joints and in the concourse corners stays correct while the sun and floodlight shadows remain dynamic. */
import * as THREE from 'three';

const cache = new WeakMap();
export function applyVertexAO(object, directShare = 0.3) {
  if (!object.isMesh || !object.geometry?.attributes?.color || Array.isArray(object.material)) return false;
  const source = object.material;
  let material = cache.get(source);
  if (!material) {
    material = source.clone();
    material.vertexColors = true;                               // keeps USE_COLOR / vColor in the program, the albedo multiply is cut below
    material.userData.vertexAO = true;
    const previous = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      previous?.call(material, shader, renderer);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <color_fragment>', '// vertex colour = baked AO, not albedo')
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
          {
            float bakedAO = clamp(vColor.r, 0.0, 1.0);
            reflectedLight.indirectDiffuse *= bakedAO;
            reflectedLight.indirectSpecular *= mix(1.0, bakedAO, 0.85);
            reflectedLight.directDiffuse *= mix(1.0, bakedAO, ${directShare.toFixed(2)});
          }`);
    };
    const key = material.customProgramCacheKey?.bind(material);
    material.customProgramCacheKey = () => `${key ? key() : ''}|vertex-ao-v7`;
    cache.set(source, material);
  }
  object.material = material;
  return true;
}
