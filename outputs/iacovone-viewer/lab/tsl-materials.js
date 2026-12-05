/* TSL prototype of the app's "soften distant detail" ground material (src/scene-3d.js softenDistantDetail, a WebGL onBeforeCompile patch) for WebGPURenderer.
   WebGPURenderer ignores onBeforeCompile: custom shading has to be expressed as a node graph. Ported here: macro colour variation (value noise at 15-60 m) and the blend of the
   tile colour towards its own average with distance (smoothstep 120-520 m, 0.75), same constants as the GLSL patch. NOT ported (would be needed for a production WebGPU build):
   the 2nd anti-tiling sample, the horizon dissolve, the pitch blade detail, the expanded-metal facades, the instanced seat shading. */
import * as TSL from 'three/tsl';
export function applyGroundSoftening(T, root) {
  const { Fn, float, vec2, vec4, uv, texture, positionView, mix, smoothstep, fract, floor, sin, dot, length } = TSL;
  const hash = p => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453));
  const noise = Fn(([p]) => { const i = floor(p), f = fract(p), u = f.mul(f).mul(float(3).sub(f.mul(2)));
    return mix(mix(hash(i), hash(i.add(vec2(1, 0))), u.x), mix(hash(i.add(vec2(0, 1))), hash(i.add(vec2(1, 1))), u.x), u.y); });
  const done = [];
  root.traverse(o => {
    if (!o.isMesh || !o.material?.map || !/^(URB_asphalt|URB_walk|URB_grass|URB_ground|ground|grass_field|asphalt|paving)/i.test(o.material.name)) return;
    if (o.material.isNodeMaterial) return;
    const m = T.MeshStandardNodeMaterial.fromMaterial ? T.MeshStandardNodeMaterial.fromMaterial(o.material) : new T.MeshStandardNodeMaterial(); const map = o.material.map;
    const base = texture(map, uv()), average = texture(map, uv()).level(float(8)), distance = length(positionView);
    const soft = mix(base.rgb, average.rgb, smoothstep(120, 520, distance).mul(0.75));
    const macro = noise(uv().mul(0.09).add(7.3)).mul(0.6).add(noise(uv().mul(0.33).add(1.7)).mul(0.4));
    m.colorNode = vec4(soft.mul(macro.mul(0.4).add(0.8)), base.a);
    m.name = o.material.name; m.side = o.material.side; m.roughness = o.material.roughness; m.metalness = o.material.metalness; done.push(m.name); o.material = m;
  });
  return [...new Set(done)];
}
