import * as THREE from 'three';

/*
 Silver zinc-coated expanded-metal cladding, built from four small procedural maps (colour, roughness, normal, alpha) that tile
 every `TILE` metres. The mesh is not modelled hole by hole: the alpha map cuts the diamonds out up close (the dark glazing
 behind shows through) and dissolves into solid silver with distance, so there is no moiré and no extra geometry.
*/
export const EXPANDED_METAL = { tile: 3.0, cells: 6, strand: 0.15 };      // 3 m tile, 6×6 diamonds (50 cm pitch), strand = 15 % of the pitch

function noise(seed) { let s = seed; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Height field: 1 on the strands, 0 in the openings, with a rounded strand profile. Returns Float32Array(size²). */
function heightField(size) {
  const { cells, strand } = EXPANDED_METAL, h = new Float32Array(size * size), pitch = size / cells;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    // diamond lattice: distance to the nearest rhombus edge (|u|+|v| = 0.5 in cell space, rhombus centred in every cell and offset on alternate rows)
    const row = Math.floor(y / pitch), fx = ((x / pitch) + (row % 2 ? 0.5 : 0)) % 1, fy = (y / pitch) % 1;
    const du = Math.abs(fx - 0.5), dv = Math.abs(fy - 0.5);
    const edge = Math.abs(du + dv - 0.34);                // distance to the rhombus outline
    const cellEdge = Math.min(fx, 1 - fx, fy, 1 - fy);    // the knots where neighbouring diamonds meet
    const along = Math.max(0, 1 - edge / (strand * 0.5));
    const knot = Math.max(0, 1 - cellEdge / (strand * 0.45));
    h[y * size + x] = Math.min(1, Math.max(along, knot * 0.8));
  }
  return h;
}

export function createExpandedMetalMaps(renderer, size = 256) {
  const rand = noise(23), h = heightField(size);
  const make = (draw, { srgb = false } = {}) => {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
    const g = canvas.getContext('2d'), image = g.createImageData(size, size); draw(image.data); g.putImageData(image, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.anisotropy = Math.min(8, renderer?.capabilities.getMaxAnisotropy?.() ?? 4);
    if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  };
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  const brushed = Array.from({ length: size }, () => rand());                 // anisotropic brushed streaks along the strands
  const color = make(d => { for (let i = 0; i < size * size; i++) { const y = (i / size) | 0, v = 196 + brushed[y] * 26 + (rand() - 0.5) * 14 - (h[i] < 0.2 ? 14 : 0); d[i * 4] = v; d[i * 4 + 1] = v + 3; d[i * 4 + 2] = v + 6; d[i * 4 + 3] = 255; } }, { srgb: true });
  const roughness = make(d => { for (let i = 0; i < size * size; i++) { const v = 255 * (0.34 + (1 - h[i]) * 0.16 + (rand() - 0.5) * 0.06); d[i * 4] = 0; d[i * 4 + 1] = v; d[i * 4 + 2] = 0; d[i * 4 + 3] = 255; } });
  const normal = make(d => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 2.2, dy = (at(x, y + 1) - at(x, y - 1)) * 2.2, l = Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
      d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
  });
  const alpha = make(d => { for (let i = 0; i < size * size; i++) { const v = h[i] > 0.12 ? 255 : 0; d[i * 4] = 0; d[i * 4 + 1] = v; d[i * 4 + 2] = 0; d[i * 4 + 3] = 255; } });
  alpha.minFilter = THREE.LinearMipmapLinearFilter;
  return { color, roughness, normal, alpha };
}

/** Planar UVs in metres / tile for a façade ring: horizontal coordinate follows the wall the vertex faces, vertical is height. */
export function projectFacadeUVs(geometry, tile = EXPANDED_METAL.tile) {
  const position = geometry.attributes.position, normal = geometry.attributes.normal, uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i), nx = normal.getX(i), nz = normal.getZ(i);
    const u = Math.abs(nz) >= Math.abs(nx) ? x * Math.sign(nz || 1) : -z * Math.sign(nx || 1);
    uv[i * 2] = u / tile; uv[i * 2 + 1] = y / tile;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

/** Applies the expanded-metal look to a (cloned) façade material. The openings dissolve into solid metal beyond ~60 m (from the outside the interior must not read through the skin as speckle). */
export function applyExpandedMetal(material, maps) {
  Object.assign(material, {
    map: maps.color, roughnessMap: maps.roughness, normalMap: maps.normal, alphaMap: maps.alpha, alphaTest: 0.5,
    color: new THREE.Color(0xd9dee1), metalness: 0.9, roughness: 1, side: THREE.DoubleSide, envMapIntensity: 0.85,
  });
  material.normalScale.set(1.1, 1.1);
  material.userData.expandedMetal = true;
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFacWorld;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFacWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vFacWorld;
      float fcHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float fcNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(fcHash(i), fcHash(i + vec2(1.0, 0.0)), f.x), mix(fcHash(i + vec2(0.0, 1.0)), fcHash(i + vec2(1.0, 1.0)), f.x), f.y); }
      // 0..1 position round the ring (64 structural bays) and the height: drives panel-to-panel drift and the weathering of the skin
      float fcBay(){ return atan(vFacWorld.z, vFacWorld.x) * 10.18591636; }`)
      .replace('#include <alphamap_fragment>', `
      #ifdef USE_ALPHAMAP
        float openCut = texture2D( alphaMap, vAlphaMapUv ).g;
        diffuseColor.a *= mix( openCut, 1.0, smoothstep( 10.0, 60.0, length( vViewPosition ) ) );
      #endif`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float bay = floor(fcBay()), panelDrift = fcHash(vec2(bay, floor(vFacWorld.y / 3.0)));
        float streak = fcNoise(vec2(fcBay() * 7.0, vFacWorld.y * 0.045));                      // long vertical runs of run-off
        float lowDirt = 1.0 - smoothstep(0.0, 11.0, vFacWorld.y);                                // the skin starts at ~9 m: a little dust and shadow gathers at the lower edge
        float tone = 0.93 + 0.11 * panelDrift - 0.10 * streak * (0.4 + 0.6 * lowDirt) - 0.07 * lowDirt;
        diffuseColor.rgb *= tone;
      }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = clamp( roughnessFactor + (fcHash(vec2(floor(fcBay()), floor(vFacWorld.y / 3.0)) + 7.0) - 0.5) * 0.12 + 0.06 * (1.0 - smoothstep(0.0, 11.0, vFacWorld.y)), 0.18, 0.9 );`);
  };
  material.customProgramCacheKey = () => 'iacovone-expanded-metal-v2';
  material.needsUpdate = true;
  return material;
}
