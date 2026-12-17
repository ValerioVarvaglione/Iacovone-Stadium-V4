import * as THREE from 'three';
// NX-2: copy of src/seat-geometry.js (R3 stays untouched) with a parametric LOD0 so a cheaper 'mid' level exists between the 1032-triangle hero seat and the 36-triangle LOD1.
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { assetUrl } from '../../release-config.js';

/*
 Stadium seat in three levels of detail. One shared geometry per level, drawn with GPU instancing.
 Local frame: origin on the concrete tread under the seat, -z towards the pitch (seat faces -z), +y up.
 Extra vertex attributes (needed by every level so they can share one material):
   aMetal  1 on steel parts (stanchions, fixing plates), 0 on the plastic shell
   aAO     baked ambient occlusion factor (1 = open, lower = tucked-away surface)
 Seat IDs and positions are untouched: they come from seat-layout.js.
*/
export const SEAT = { width: 0.5, panDepth: 0.46, panTop: 0.44, backTop: 0.9 };

function tag(geometry, { metal = 0, ao = 1 } = {}) {
  geometry.deleteAttribute('uv');
  const n = geometry.attributes.position.count;
  geometry.setAttribute('aMetal', new THREE.BufferAttribute(new Float32Array(n).fill(metal), 1));
  geometry.setAttribute('aAO', new THREE.BufferAttribute(new Float32Array(n).fill(ao), 1));
  return geometry;
}

/** Bend the part in z by k·x² and shear the normals with the inverse-transpose of the Jacobian (keeps shading correct). */
function bendZ(geometry, k) {
  const position = geometry.attributes.position, normal = geometry.attributes.normal;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    position.setZ(i, position.getZ(i) + k * x * x);
    const nx = normal.getX(i) - 2 * k * x * normal.getZ(i), ny = normal.getY(i), nz = normal.getZ(i);
    const l = Math.hypot(nx, ny, nz) || 1; normal.setXYZ(i, nx / l, ny / l, nz / l);
  }
  position.needsUpdate = normal.needsUpdate = true;
  return geometry;
}
/** Dish the pan: lower the centre by `depth` with a smooth falloff towards the edges. */
function dishY(geometry, depth, halfW, halfD) {
  const position = geometry.attributes.position, normal = geometry.attributes.normal;
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i) / halfW, v = position.getZ(i) / halfD, f = (1 - u * u) * (1 - v * v);
    position.setY(i, position.getY(i) - depth * Math.max(0, f));
    const dx = depth * 2 * u / halfW * (1 - v * v), dz = depth * 2 * v / halfD * (1 - u * u);   // d(y)/dx, d(y)/dz
    const nx = normal.getX(i) + dx * normal.getY(i), nz = normal.getZ(i) + dz * normal.getY(i), ny = normal.getY(i);
    const l = Math.hypot(nx, ny, nz) || 1; normal.setXYZ(i, nx / l, ny / l, nz / l);
  }
  position.needsUpdate = normal.needsUpdate = true;
  return geometry;
}
/** Vertex AO from orientation: undersides and rear faces are tucked in. */
function shade(geometry, { under = 0.5, rear = 0.82, front = 1 } = {}) {
  const normal = geometry.attributes.normal, ao = geometry.attributes.aAO;
  for (let i = 0; i < ao.count; i++) {
    const ny = normal.getY(i), nz = normal.getZ(i);
    ao.setX(i, Math.min(ao.getX(i), ny < -0.4 ? under : nz > 0.6 ? rear : front));
  }
  return geometry;
}

function box(w, h, d, x, y, z, tags, rx = 0) {
  const geometry = new THREE.BoxGeometry(w, h, d);
  if (rx) geometry.rotateX(rx);
  geometry.translate(x, y, z);
  return tag(geometry, tags);
}

/** LOD0 (< ~14 m): curved pan with dished surface, curved reclined back, rounded edges, steel stanchions and floor plates. */
export function buildSeatLOD0(q = 'full') {
  const full = q === 'full', S = full ? 2 : 1;
  const { width, panDepth, panTop, backTop } = SEAT;
  if (!full) {                                                  // mid: eight plain boxes (~96 triangles) with the same proportions, tilt and AO tags as the hero seat
    const backH = backTop - panTop - 0.02, tilt = 0.2, P = [
      shade(box(width, 0.05, panDepth, 0, panTop - 0.025, -0.01, { ao: 1 }), { under: 0.5, rear: 0.9 }),
      shade(box(width - 0.02, backH, 0.045, 0, panTop + 0.02 + backH / 2 * Math.cos(tilt), panDepth / 2 - 0.02 + backH / 2 * Math.sin(tilt), { ao: 1 }, -tilt), { under: 0.55, rear: 0.78 }),
    ];
    for (const side of [-1, 1]) {
      const x = side * (width / 2 - 0.05);
      P.push(shade(box(0.034, 0.1, panDepth - 0.08, side * (width / 2 - 0.02), panTop + 0.015, -0.03, { ao: 1 }), { under: 0.55, rear: 0.85 }));
      P.push(shade(box(0.035, panTop - 0.06, 0.07, x, (panTop - 0.06) / 2 + 0.02, 0.1, { metal: 1, ao: 0.8 }, 0.05), { under: 0.5, rear: 0.7 }));
      P.push(box(0.1, 0.02, 0.16, x, 0.01, 0.12, { metal: 1, ao: 0.6 }));
    }
    const m = mergeGeometries(P, false); P.forEach(p => p.dispose()); m.computeBoundingSphere(); return m;
  }
  const pan = new RoundedBoxGeometry(width, 0.05, panDepth, S, 0.022);
  dishY(pan, 0.014, width / 2, panDepth / 2); pan.translate(0, panTop - 0.025, -0.01);
  shade(tag(pan, { ao: 1 }), { under: 0.5, rear: 0.9 });
  const backH = backTop - panTop - 0.02, backTilt = 0.2;
  const back = new RoundedBoxGeometry(width - 0.02, backH, 0.045, S, 0.02);
  bendZ(back, -0.55);                                           // concave seen from the front
  back.rotateX(-backTilt);                                       // reclined: top leans towards +z
  back.translate(0, panTop + 0.02 + backH / 2 * Math.cos(backTilt), panDepth / 2 - 0.02 + backH / 2 * Math.sin(backTilt));
  shade(tag(back, { ao: 1 }), { under: 0.55, rear: 0.78 });
  // moulded side cheeks (the raised edge of a stadium shell) and a rolled top rim on the backrest: they catch light and give the seat a thickness instead of two plates
  const cheeks = [-1, 1].map(side => {
    const cheek = new RoundedBoxGeometry(0.034, 0.1, panDepth - 0.08, 1, 0.014); cheek.translate(side * (width / 2 - 0.02), panTop + 0.015, -0.03);
    return shade(tag(cheek, { ao: 1 }), { under: 0.55, rear: 0.85 });
  });
  const rim = new RoundedBoxGeometry(width - 0.04, 0.04, 0.062, 1, 0.019);
  rim.rotateX(-backTilt); rim.translate(0, backTop - 0.012, panDepth / 2 - 0.02 + (backH + 0.02) / 2 * Math.sin(backTilt) * 2 - 0.004);
  shade(tag(rim, { ao: 1 }), { under: 0.55, rear: 0.8 });
  const parts = [pan, back, ...cheeks, rim];
  // steel: two side stanchions angled slightly forward, a rear cross-brace, floor plates with fixings
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - 0.05);
    parts.push(shade(box(0.035, panTop - 0.06, 0.07, x, (panTop - 0.06) / 2 + 0.02, 0.1, { metal: 1, ao: 0.8 }, 0.05), { under: 0.5, rear: 0.7 }));
    parts.push(box(0.1, 0.02, 0.16, x, 0.01, 0.12, { metal: 1, ao: 0.6 }));
    if (full) { parts.push(box(0.03, 0.012, 0.03, x - side * 0.03, 0.026, 0.07, { metal: 1, ao: 0.6 }));       // bolt heads
    parts.push(box(0.03, 0.012, 0.03, x - side * 0.03, 0.026, 0.17, { metal: 1, ao: 0.6 })); }
  }
  parts.push(box(width - 0.12, 0.03, 0.04, 0, panTop - 0.075, 0.16, { metal: 1, ao: 0.5 }));
  const merged = mergeGeometries(parts.map(p => (p.index ? p.toNonIndexed() : p)), false);   // RoundedBoxGeometry is non-indexed
  parts.forEach(p => p.dispose());
  merged.computeBoundingSphere();
  return merged;
}

/** LOD1 (~14–70 m): shell as two tilted slabs plus one pedestal. */
export function buildSeatLOD1() {
  const { width, panDepth, panTop, backTop } = SEAT;
  const parts = [
    shade(box(width, 0.06, panDepth, 0, panTop - 0.03, -0.01, {}), { under: 0.5 }),
    shade(box(width - 0.03, backTop - panTop, 0.05, 0, (backTop + panTop) / 2, panDepth / 2 + 0.03, {}, -0.2), { rear: 0.8 }),
    shade(box(width - 0.1, panTop - 0.07, 0.08, 0, (panTop - 0.07) / 2 + 0.01, 0.1, { metal: 1, ao: 0.7 }), { under: 0.5 }),
  ];
  const merged = mergeGeometries(parts, false); parts.forEach(p => p.dispose()); merged.computeBoundingSphere();
  return merged;
}

/** LOD2 (far, also the whole bowl seen from outside): cushion and backrest as two quads, 4 triangles. Lit, seat-coloured, and cheap
    enough to draw all ~17 000 seats in the exterior view so the speckle and the TARANTO mosaic are visible from the first frame. */
export function buildSeatLOD2() {
  const { width, panDepth, panTop, backTop } = SEAT;
  const pan = new THREE.PlaneGeometry(width, panDepth).rotateX(-Math.PI / 2).translate(0, panTop, -0.01);
  const back = new THREE.PlaneGeometry(width - 0.03, backTop - panTop).rotateY(Math.PI).rotateX(0.2).translate(0, (backTop + panTop) / 2, panDepth / 2 + 0.03);
  const merged = mergeGeometries([tag(pan, { ao: 0.9 }), tag(back, { ao: 0.95 })], false);
  [pan, back].forEach(p => p.dispose());
  merged.computeBoundingSphere();
  return merged;
}

/** Material patch: steel mask, baked AO, and (V7) the plastic of the shell: real ambientCG Plastic017A grain (CC0, triplanar in seat space, tile 25 cm) as bump + roughness
    within ~30 m of the camera, a per-seat tint / roughness drift (hash of the instance position) so a block of seats is never a row of clones.
    Works on any MeshStandardMaterial with the aMetal / aAO vertex attributes (instancing optional). */
let seatGrain = null;
function grainTexture() {
  if (seatGrain || typeof document === 'undefined') return seatGrain;
  seatGrain = new THREE.TextureLoader().load(assetUrl('textures/seat_plastic_normal.jpg', import.meta.env?.BASE_URL ?? '/'));
  seatGrain.wrapS = seatGrain.wrapT = THREE.RepeatWrapping; seatGrain.anisotropy = 4;
  return seatGrain;
}
export function patchSeatMaterial(material) {
  material.onBeforeCompile = shader => {
    shader.uniforms.uSeatGrain = { value: grainTexture() };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aMetal;\nattribute float aAO;\nvarying float vMetal;\nvarying float vAO;\nvarying vec3 vSeatLocal;\nvarying vec3 vSeatNormal;\nvarying float vSeatSeed;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vMetal = aMetal; vAO = aAO; vSeatLocal = position; vSeatNormal = normal;
        #ifdef USE_INSTANCING
          vSeatSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
        #else
          vSeatSeed = 0.5;
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vMetal; varying float vAO; varying vec3 vSeatLocal; varying vec3 vSeatNormal; varying float vSeatSeed;
        uniform sampler2D uSeatGrain;
        vec3 seatBump( vec3 surfPos, vec3 surfNorm, vec2 dHdxy, float faceDirection ) {
          vec3 vSigmaX = normalize( dFdx( surfPos.xyz ) ), vSigmaY = normalize( dFdy( surfPos.xyz ) );
          vec3 R1 = cross( vSigmaY, surfNorm ), R2 = cross( surfNorm, vSigmaX );
          float fDet = dot( vSigmaX, R1 ) * faceDirection;
          vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
          return normalize( abs( fDet ) * surfNorm - vGrad );
        }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb * (0.93 + 0.14 * vSeatSeed), vec3(0.6, 0.62, 0.65), vMetal) * vAO;')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor + (vSeatSeed - 0.5) * 0.14, 0.36, vMetal);
        float seatNear = 1.0 - smoothstep(8.0, 30.0, length( vViewPosition ));
        float seatGrainH = 0.0;
        if ( seatNear > 0.0 && vMetal < 0.5 ) {
          vec3 an = abs( vSeatNormal ); vec2 gp = an.y > max( an.x, an.z ) ? vSeatLocal.xz : ( an.z > an.x ? vSeatLocal.xy : vSeatLocal.zy );
          seatGrainH = dot( texture2D( uSeatGrain, gp * 4.0 ).rgb, vec3( 0.33 ) ) - 0.5;
          roughnessFactor = clamp( roughnessFactor + seatGrainH * 0.25 * seatNear, 0.2, 0.95 );
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if ( seatNear > 0.0 && vMetal < 0.5 ) normal = seatBump( - vViewPosition, normal, vec2( dFdx( seatGrainH ), dFdy( seatGrainH ) ) * 0.9 * seatNear, faceDirection );`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.85, vMetal);');
  };
  material.customProgramCacheKey = () => 'iacovone-seat-v3';
  material.needsUpdate = true;
  return material;
}

export const seatTriangles = geometry => (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
