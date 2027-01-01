// NX · Seat renderer. Seats are static GPU buffers grouped in spatial chunks (≈ one grid cell × tier): no per-seat object, no per-frame data writes.
// - Each chunk owns ONE matrix buffer and ONE state buffer shared by its three LOD meshes (detailed / simple / quad); the LOD is chosen per chunk by distance (hysteresis), by toggling `visible`.
// - Three.js frustum culling works per chunk (bounding sphere); the chunk is also the unit of picking candidate sets and of progressive loading.
// - State (available/sold/reserved/blocked/held), hover, selection and a baked light factor live in ONE per-instance attribute aSeat = (state, flags, bake): changing a seat touches 3 floats.
// - Shading is a deliberately small custom shader (hemisphere + one key light × baked light + fog): see docs NX0 micro-benchmark (specialised material ≈ 25 % cheaper than stock PBR, same quality target for seats).
import * as THREE from 'three';
import { buildSeatLOD0, buildSeatLOD1, buildSeatLOD2 } from './seat-geometry-nx.js';
import { createGrid } from '../core/spatial-grid.js';

export const FLAG = Object.freeze({ HOVER: 1, SELECTED: 2 });
const VERT = /* glsl */`
  #include <common>
  #include <fog_pars_vertex>
  attribute vec3 aSeat; attribute float aAO; attribute float aMetal;
  varying vec3 vN; varying vec3 vPaint; varying vec3 vSeat; varying float vAO; varying float vMetal; varying vec3 vWorld;
  void main() {
    vec4 wp = instanceMatrix * vec4(position, 1.0);
    vN = normalize(mat3(instanceMatrix) * normal); vPaint = instanceColor; vSeat = aSeat; vAO = aAO; vMetal = aMetal; vWorld = wp.xyz;
    vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const FRAG = /* glsl */`
  #include <common>
  #include <fog_pars_fragment>
  uniform vec3 uSky; uniform vec3 uGround; uniform vec3 uKeyDir; uniform vec3 uKey; uniform float uExposure;
  uniform vec3 uSold; uniform vec3 uReserved; uniform vec3 uBlocked; uniform vec3 uHeld; uniform vec3 uSelected; uniform vec3 uHover; uniform vec3 uSteel; uniform float uDim; uniform float uGlow;
  varying vec3 vN; varying vec3 vPaint; varying vec3 vSeat; varying float vAO; varying float vMetal; varying vec3 vWorld;
  void main() {
    vec3 n = normalize(vN); float st = vSeat.x + 0.5;
    vec3 base = vPaint;
    if (st > 4.0) base = uHeld; else if (st > 3.0) base = uBlocked; else if (st > 2.0) base = mix(vPaint * 0.8, uReserved, 0.5); else if (st > 1.0) base = mix(vPaint * 0.18, uSold, 0.7);   // subscribers keep the seat artwork (TARANTO mosaic) under a violet tint; sold seats go dark
    base = mix(base, uSteel, vMetal);
    float sel = step(1.5, vSeat.y); float hov = mod(vSeat.y, 2.0);
    base = mix(base, uSelected, sel * (1.0 - vMetal));
    vec3 hemi = mix(uGround, uSky, n.y * 0.5 + 0.5);
    float key = max(dot(n, normalize(uKeyDir)), 0.0);
    vec3 lit = base * (hemi * vAO + uKey * key * vSeat.z) * uExposure * uDim;
    float lm = max(lit.r, max(lit.g, lit.b)); if (lm > 0.8) lit *= (0.8 + 0.15 * (1.0 - exp(-(lm - 0.8) * 3.0))) / lm;         // soft shoulder: white seats stay below the bloom threshold (only selected / hovered seats glow)
    lit += uSelected * sel * (1.0 - vMetal) * uGlow + uHover * hov * 0.55 * (1.0 - vMetal);       // selected / hovered seats glow (picked up by the bloom threshold)
    gl_FragColor = vec4(lit, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

export function createSeatMaterial(look) {
  const c = hex => new THREE.Color(hex);
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uSky: { value: c(look.sky) }, uGround: { value: c(look.ground) }, uKeyDir: { value: new THREE.Vector3(...look.keyDir) }, uKey: { value: c(look.key) }, uExposure: { value: look.exposure ?? 1 }, uDim: { value: 1 }, uGlow: { value: look.glow ?? 0.9 },
    uSold: { value: c(look.sold) }, uReserved: { value: c(look.reserved) }, uBlocked: { value: c(look.blocked) }, uHeld: { value: c(look.held) }, uSelected: { value: c(look.selected) }, uHover: { value: c(look.hover) }, uSteel: { value: c(look.steel) } }]);
  return new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, fog: true });
}

/** @param opts { store, paint: Uint32Array|null, look, scene, chunkCell, lodRadii: [r0, r1], merge } merge = the far seats are drawn by the coarse chunks also while some are near: one call for many chunks; the near ones are skipped there, seat by seat, in the vertex shader (uFar) */
export function createSeatInstances({ store, paint = null, look, scene, chunkCell = 8, lodRadii = [7, 24, 78], hysteresis = 0.08, geometries = null, merge = false }) {
  const n = store.count, material = createSeatMaterial(look);
  const geos = geometries ?? [buildSeatLOD0('full'), buildSeatLOD0('mid'), buildSeatLOD1(), buildSeatLOD2()];   // 0 hero (~1000 tris) · 1 mid (~300) · 2 lite (36) · 3 quad (4)
  // share GPU vertex buffers between chunks: every chunk geometry references the SAME attribute objects, only the instance buffers differ
  const group = new THREE.Group(); group.name = 'NX_SEATS'; scene.add(group);
  const tint = new THREE.Color();
  // Two chunkings of the SAME seats: fine (LOD by distance, tight frustum culling near the camera) and coarse (one cheap quad level, ~25 draw calls) used when the whole bowl is far (hero / panorama).
  function buildSet(cell, levels, tag) {
    const grid = createGrid(store.x, store.z, n, cell), byKey = new Map(), chunkOf = new Int32Array(n), localOf = new Int32Array(n), chunks = [];
    for (let i = 0; i < n; i++) { const key = grid.cellOf[i] * 4 + store.tier[i]; let a = byKey.get(key); if (!a) byKey.set(key, a = []); a.push(i); }
    for (const items of byKey.values()) {
      const m = items.length, matrices = new Float32Array(m * 16), colors = new Float32Array(m * 3), seat = new Float32Array(m * 3);
      let cx = 0, cy = 0, cz = 0; for (const i of items) { cx += store.x[i]; cy += store.y[i]; cz += store.z[i]; } cx /= m; cy /= m; cz /= m; let rad = 0;
      items.forEach((i, k) => {
        const c = Math.cos(store.yaw[i]), s = Math.sin(store.yaw[i]), o = k * 16;
        matrices[o] = c; matrices[o + 2] = -s; matrices[o + 5] = 1; matrices[o + 8] = s; matrices[o + 10] = c; matrices[o + 12] = store.x[i]; matrices[o + 13] = store.floorY[i]; matrices[o + 14] = store.z[i]; matrices[o + 15] = 1;
        tint.setHex(paint ? paint[i] : 0xdddddd); colors[k * 3] = tint.r; colors[k * 3 + 1] = tint.g; colors[k * 3 + 2] = tint.b;
        seat[k * 3] = store.status[i]; seat[k * 3 + 1] = 0; seat[k * 3 + 2] = 1;
        chunkOf[i] = chunks.length; localOf[i] = k; rad = Math.max(rad, Math.hypot(store.x[i] - cx, store.y[i] - cy, store.z[i] - cz));
      });
      const matAttr = new THREE.InstancedBufferAttribute(matrices, 16), colAttr = new THREE.InstancedBufferAttribute(colors, 3), seatAttr = new THREE.InstancedBufferAttribute(seat, 3);
      seatAttr.setUsage(THREE.DynamicDrawUsage);
      const meshes = levels.map(level => {
        const base = geos[level], g = new THREE.BufferGeometry(); g.index = base.index; for (const [name, attr] of Object.entries(base.attributes)) g.setAttribute(name, attr); g.setAttribute('aSeat', seatAttr);
        const mesh = new THREE.InstancedMesh(g, material, m); mesh.instanceMatrix = matAttr; mesh.instanceColor = colAttr; mesh.count = m; mesh.frustumCulled = true; mesh.visible = false; mesh.name = `NX_SEATS_${tag}${chunks.length}_L${level}`;
        mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), rad + 2); mesh.matrixAutoUpdate = false; group.add(mesh); return mesh;
      });
      chunks.push({ items, center: new THREE.Vector3(cx, cy, cz), radius: rad + 1.5, meshes, seatAttr, level: -1, dirty: false });
    }
    return { chunks, chunkOf, localOf };
  }
  const fine = buildSet(chunkCell, merge ? [0, 1, 2] : [0, 1, 2, 3], 'f'), coarse = buildSet(merge ? 34 : chunkCell * 4, [3], 'c'), sets = [fine, coarse];
  let far = null; if (merge) { const N = fine.chunks.length, d = new Uint8Array(N).fill(255), t = new THREE.DataTexture(d, N, 1, THREE.RedFormat); t.unpackAlignment = 1; t.needsUpdate = true; far = { d, t }; material.uniforms.uFar = { value: t }; for (const c of coarse.chunks) { const a = new Uint16Array(c.items.length); c.items.forEach((i, k) => { a[k] = fine.chunkOf[i] + 1; }); for (const m of c.meshes) m.geometry.setAttribute('aFine', new THREE.InstancedBufferAttribute(a, 1)); } }
  const chunks = fine.chunks, chunkOf = fine.chunkOf, localOf = fine.localOf;
  /** per-frame: choose each chunk's level by distance (with hysteresis). Returns counts for diagnostics. */
  const stats = { chunks: chunks.length, coarseChunks: coarse.chunks.length, coarse: false, visibleChunks: 0, levelChunks: [0, 0, 0, 0], instances: [0, 0, 0, 0] };
  const frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), sphere = new THREE.Sphere();
  let useCoarse = false; const bowlCentre = new THREE.Vector3(0, 8, 0), COARSE_FROM = 100 + 12;      // bowl radius ~100 m: beyond COARSE_FROM + lod2 every seat is a quad anyway
  function update(camera, { lod0 = lodRadii[0], lod1 = lodRadii[1], lod2 = lodRadii[2], hide = false } = {}) {
    camera.updateMatrixWorld(); pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pv);
    stats.visibleChunks = 0; stats.levelChunks.fill(0); stats.instances.fill(0);
    const dc = camera.position.distanceTo(bowlCentre), want = dc > COARSE_FROM + lod2 * (useCoarse ? 0.95 : 1.05); useCoarse = want; stats.coarse = want;
    if (merge) return mergedUpdate(camera, [lod0, lod1, lod2], hide, want);
    const active = want ? coarse.chunks : chunks, idle = want ? chunks : coarse.chunks;
    for (const ch of idle) if (ch.level !== -1) { ch.meshes.forEach(m => { m.visible = false; }); ch.level = -1; }
    for (const ch of active) {
      sphere.center.copy(ch.center); sphere.radius = ch.radius; const seen = !hide && frustum.intersectsSphere(sphere);
      let level = -1;
      if (seen) {
        if (want) level = 0;
        else { const d = camera.position.distanceTo(ch.center) - ch.radius, h = ch.level === -1 ? 0 : hysteresis;
          const lim = [lod0, lod1, lod2]; level = 3; for (let k = 0; k < 3; k++) { const e = ch.level >= 0 && ch.level <= k ? lim[k] * (1 + h) : lim[k] * (1 - h); if (d < e) { level = k; break; } } }
      }
      if (level !== ch.level) { ch.meshes.forEach((m, k) => { m.visible = k === level; }); ch.level = level; }
      if (level >= 0) { stats.visibleChunks++; const L = want ? 3 : level; stats.levelChunks[L]++; stats.instances[L] += ch.items.length; }
    }
    for (const set of sets) for (const ch of set.chunks) if (ch.dirty) { ch.seatAttr.needsUpdate = true; ch.dirty = false; }
    return stats;
  }
  function mergedUpdate(camera, lim, hide, want) { let moved = false;
    chunks.forEach((ch, c) => { let level = -1, near = false; if (!want) { const d = camera.position.distanceTo(ch.center) - ch.radius, h = ch.near ? hysteresis : 0; for (let k = 0; k < 3; k++) { const e = ch.near && ch.last <= k ? lim[k] * (1 + h) : lim[k] * (1 - h); if (d < e) { level = k; near = true; break; } } }
      if (near !== !!ch.near) { ch.near = near; far.d[c] = near ? 0 : 255; moved = true; } ch.last = near ? level : 9; sphere.center.copy(ch.center); sphere.radius = ch.radius; if (near && (hide || !frustum.intersectsSphere(sphere))) level = -1;
      if (level !== ch.level) { ch.meshes.forEach((m, k) => { m.visible = k === level; }); ch.level = level; } if (level >= 0) { stats.visibleChunks++; stats.levelChunks[level]++; stats.instances[level] += ch.items.length; } });
    for (const ch of coarse.chunks) { sphere.center.copy(ch.center); sphere.radius = ch.radius; const level = !hide && frustum.intersectsSphere(sphere) ? 0 : -1; if (level !== ch.level) { ch.meshes[0].visible = level === 0; ch.level = level; } if (level === 0) { stats.visibleChunks++; stats.levelChunks[3]++; stats.instances[3] += ch.items.length; } }
    if (moved) far.t.needsUpdate = true; for (const set of sets) for (const ch of set.chunks) if (ch.dirty) { ch.seatAttr.needsUpdate = true; ch.dirty = false; } return stats; }
  const each = (i, fn) => { for (const set of sets) { const c = set.chunks[set.chunkOf[i]]; fn(c.seatAttr.array, set.localOf[i] * 3); c.dirty = true; } };
  const visibleSeat = i => { if (merge) return coarse.chunks[coarse.chunkOf[i]].level >= 0 || chunks[chunkOf[i]].level >= 0; const set = useCoarse ? coarse : fine; return set.chunks[set.chunkOf[i]].level >= 0; };
  return { group, material, chunks, chunkOf, localOf, stats, update, visibleSeat,
    setFlag(i, bit, on) { each(i, (arr, o) => { arr[o + 1] = on ? (arr[o + 1] | bit) : (arr[o + 1] & ~bit); }); },
    flagsOf(i) { const c = chunks[chunkOf[i]]; return c.seatAttr.array[localOf[i] * 3 + 1]; },
    setState(i) { each(i, (arr, o) => { arr[o] = store.status[i]; }); },
    refreshStates() { for (let i = 0; i < n; i++) each(i, (arr, o) => { arr[o] = store.status[i]; }); },
    setBake(values) { for (let i = 0; i < n; i++) each(i, (arr, o) => { arr[o + 2] = values[i]; }); },
    setLook(l) { const u = material.uniforms; for (const [k, v] of Object.entries(l)) { const U = u['u' + k[0].toUpperCase() + k.slice(1)]; if (!U) continue; if (U.value.isColor) U.value.set(v); else if (U.value.isVector3) U.value.set(...v); else U.value = v; } },
    triangles() { let t = 0; for (const set of sets) for (const c of set.chunks) { if (c.level < 0) continue; const g = geos[set === coarse ? 3 : c.level]; t += (g.index ? g.index.count : g.attributes.position.count) / 3 * c.items.length; } return t; },
    dispose() { geos.forEach(g => g.dispose()); material.dispose(); far?.t.dispose(); group.removeFromParent(); } };
}
