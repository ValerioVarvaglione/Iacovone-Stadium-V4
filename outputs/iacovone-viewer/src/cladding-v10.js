import * as THREE from 'three';

/*
 V10 material pilot — silver aluminium cladding, three variants selected with ?clad=A|B|C (default stays the V9 expanded-metal look until the owner approves one).
 Reference (private photos, see docs/v10/V10_PHOTOGRAPHIC_AUDIT.md): the real skin is SOLID silver aluminium with a fine embossed/quilted micro-relief, long curved vertical seams
 and strong panel-to-panel brightness drift; it is not a perforated mesh (the V9 look showed the dark glazing through the openings, hence the blue-grey cast).
 Panel size, emboss pitch and seam spacing are ESTIMATED from photos without a dimensional reference (1.2 m panel, 7.5 cm emboss cell): they are tuning values, not survey data.
 Nothing is modelled hole by hole: relief lives in a tiling normal map (mipmapped, anisotropic) and in a derivative-faded shader term, so there is no moiré at distance.
   A  optimised PBR  : solid silver, per-panel tone/roughness drift, seams in colour + roughness only (256 px map, no normal map)
   B  PBR + micro-normal: A + embossed micro-relief and seam grooves (512 px normal), roughness variation
   C  advanced       : B + brushed streaks, panel "oil-canning" (low-frequency normal drift), roof standing-seam ribs and joints, fresnel lift at grazing angles
*/
export const CLAD = { tile: 1.2, cells: 16, variants: ['A', 'B', 'C'] };

function noise(seed) { let s = seed; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Height field of one panel: 1 at the crest of each quilted diamond, 0 in the valley, plus seam grooves on the left and bottom edge. */
function heightField(size, cells) {
  const h = new Float32Array(size * size), pitch = size / cells;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fx = (x % pitch) / pitch, fy = (y % pitch) / pitch, du = Math.abs(fx - 0.5), dv = Math.abs(fy - 0.5);
    let v = 1 - (du + dv) * 2;                                   // pyramid per cell (diamond when the cell is rotated 45° by the lighting)
    v = Math.max(0, v) ** 0.8;
    const seamX = Math.min(1, x / (size * 0.018)), seamY = Math.min(1, y / (size * 0.012));
    h[y * size + x] = v * (0.55 + 0.45 * seamX * seamY) * (0.86 + 0.14 * Math.min(seamX, seamY));
  }
  return h;
}

export function createCladdingMaps(variant, renderer) {
  const size = variant === 'A' ? 256 : 512, rand = noise(41), h = heightField(size, CLAD.cells);
  const aniso = Math.min(8, renderer?.capabilities.getMaxAnisotropy?.() ?? 4);
  const make = (draw, { srgb = false } = {}) => {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
    const g = canvas.getContext('2d'), image = g.createImageData(size, size); draw(image.data); g.putImageData(image, 0, 0);
    const texture = new THREE.CanvasTexture(canvas); texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.anisotropy = aniso;
    if (srgb) texture.colorSpace = THREE.SRGBColorSpace; return texture;
  };
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  const streak = Array.from({ length: size }, () => rand());      // vertical brushed streaks (one value per column)
  const color = make(d => {
    for (let i = 0; i < size * size; i++) {
      const x = i % size, y = (i / size) | 0, seam = (x < size * 0.012 ? 1 : 0) + (y < size * 0.008 ? 0.6 : 0);
      const facet = variant === 'A' ? 0 : (h[i] - 0.5) * 16;                // emboss shading baked only where there is no normal map to do it
      const v = 206 + (variant === 'C' ? streak[x] * 14 : streak[x] * 6) + (rand() - 0.5) * 6 + (variant === 'A' ? 0 : facet * 0.35) - seam * 26;
      d[i * 4] = v; d[i * 4 + 1] = v + 2; d[i * 4 + 2] = v + 4; d[i * 4 + 3] = 255;
    }
  }, { srgb: true });
  const roughness = make(d => { for (let i = 0; i < size * size; i++) { const x = i % size, y = (i / size) | 0, seam = x < size * 0.012 || y < size * 0.008 ? 0.12 : 0; const v = 255 * (0.40 + (1 - h[i]) * (variant === 'A' ? 0.04 : 0.12) + (rand() - 0.5) * 0.05 + seam); d[i * 4] = 0; d[i * 4 + 1] = v; d[i * 4 + 2] = 0; d[i * 4 + 3] = 255; } });
  const maps = { color, roughness };
  if (variant !== 'A') maps.normal = make(d => {
    const k = variant === 'C' ? 1.9 : 1.3;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * k, dy = (at(x, y + 1) - at(x, y - 1)) * k, l = Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
      d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
  });
  return maps;
}

/** Planar UVs in metres / tile (same projection as V9: horizontal follows the wall the vertex faces, vertical is height). */
export function projectCladdingUVs(geometry, tile = CLAD.tile) {
  const p = geometry.attributes.position, n = geometry.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = n.getX(i), nz = n.getZ(i), u = Math.abs(nz) >= Math.abs(nx) ? x * Math.sign(nz || 1) : -z * Math.sign(nx || 1);
    uv[i * 2] = u / tile; uv[i * 2 + 1] = y / tile;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geometry;
}

const GLSL_COMMON = `
  varying vec3 vClWorld;
  float clHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float clNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(clHash(i), clHash(i + vec2(1.0, 0.0)), f.x), mix(clHash(i + vec2(0.0, 1.0)), clHash(i + vec2(1.0, 1.0)), f.x), f.y); }
  float clBay(){ return atan(vClWorld.z, vClWorld.x) * 85.0 / ${CLAD.tile.toFixed(2)}; }   // panel index round the ring at ~85 m radius`;

function hookWorld(shader) {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vClWorld;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvClWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>${GLSL_COMMON}`);
}

/** Facade skin: solid silver aluminium. Replaces the V9 perforated look. */
export function applyCladding(material, variant, maps) {
  Object.assign(material, { map: maps.color, roughnessMap: maps.roughness, normalMap: maps.normal ?? null, alphaMap: null, alphaTest: 0, color: new THREE.Color(0xdfe3e6),
    metalness: variant === 'A' ? 0.78 : 0.86, roughness: 1, side: THREE.DoubleSide, envMapIntensity: 0.85 });
  if (maps.normal) material.normalScale.set(variant === 'C' ? 0.8 : 0.6, variant === 'C' ? 0.8 : 0.6);
  material.userData.cladding = variant;
  material.onBeforeCompile = shader => {
    hookWorld(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float bay = floor(clBay() / 2.0);                                      // vertical bands of two panels, like the long vertical seams in the photos
          float drift = clHash(vec2(bay, 3.0)), wide = clNoise(vec2(clBay() * 0.05, vClWorld.y * 0.02));
          float lowDirt = 1.0 - smoothstep(0.0, 9.0, vClWorld.y);
          diffuseColor.rgb *= ${variant === 'A' ? '0.96 + 0.08 * drift' : '0.93 + 0.10 * drift + 0.08 * (wide - 0.5)'} - 0.05 * lowDirt; }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (clHash(vec2(floor(clBay() / 2.0), 9.0)) - 0.5) * ${variant === 'A' ? '0.05' : '0.12'}, 0.22, 0.85);`);
    if (variant === 'C') shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { // oil-canning: every panel leans a little differently, which is what makes the real skin sparkle panel by panel under low sun
          float pb = floor(clBay() / 2.0), pr = 0.0;
          vec3 lean = vec3(clHash(vec2(pb, pr) + 1.7) - 0.5, clHash(vec2(pb, pr) + 8.1) - 0.5, clHash(vec2(pb, pr) + 3.3) - 0.5);
          normal = normalize(normal + normalize((viewMatrix * vec4(lean, 0.0)).xyz) * 0.07); }`);
  };
  material.customProgramCacheKey = () => `iacovone-cladding-v10-${variant}`;
  material.needsUpdate = true; return material;
}

/** Roof panels: pale silver standing-seam. A = colour only; B/C add fine ribs (derivative-faded so they never alias); C adds panel joints. */
export function applyRoofSeams(material, variant) {
  Object.assign(material, { map: null, normalMap: null, roughnessMap: null, metalnessMap: null, roughness: 0.5, metalness: 0.4, envMapIntensity: 0.7 });
  material.color.set(0xd5dade);
  material.userData.cladding = variant;
  if (variant === 'A') return material;
  material.onBeforeCompile = shader => {
    hookWorld(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        float a = atan(vClWorld.z, vClWorld.x), rc = a * 85.0 / 0.42, fw = fwidth(rc);
        float aa = 1.0 - smoothstep(0.28, 0.7, fw);                                       // fade ribs out as soon as they get close to a pixel
        vec3 tdir = normalize(vec3(-sin(a), 0.0, cos(a)));
        float rib = cos(6.2831853 * rc) * 0.16 * aa;
        ${variant === 'C' ? 'float jc = vClWorld.y * 0.0 + length(vClWorld.xz) / 3.2; float jfw = fwidth(jc); rib += (smoothstep(0.96, 1.0, fract(jc)) - smoothstep(0.0, 0.04, fract(jc))) * 0.10 * (1.0 - smoothstep(0.3, 0.8, jfw));' : ''}
        normal = normalize(normal + normalize((viewMatrix * vec4(tdir, 0.0)).xyz) * rib);
      }`);
  };
  material.customProgramCacheKey = () => `iacovone-roofseams-v10-${variant}`;
  material.needsUpdate = true; return material;
}
