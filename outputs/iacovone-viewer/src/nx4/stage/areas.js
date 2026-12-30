// NX-4.1 · What a person can point at BEFORE single seats: stands, rings, blocks. One transparent surface laid on the real rows (the runs of physical places of the bowl), so it ends where the seats end: stairs, aisles, openings stay free.
// It is tested against the depth of the stadium: roof, walls and the upper ring hide it like anything else. One draw call for all blocks; numbers and prices are labels of the page (ui/parts.js), once; nothing is drawn when a block is open.
import * as THREE from 'three';
import { REAL } from '../../lab/stadium-real.js';
import { placeRuns } from '../core/seat-model.js';
const LIFT = 0.98, ringOf = t => (t ? REAL.upper : REAL.lower);                       // metres above the step: just over the seat backs
export const LEVELS = ['high', 'mid', 'low', 'split', 'none'];
/** pure: arrays of the surface. Straight runs keep only their ends, curved ones every seat */
export function areaGeometry(m) {
  const P = m.places, B = m.blockOfPlace, pos = [], edge = [], blk = [], idx = [], rows = new Map(), parts = [];
  for (const [a, b] of placeRuns(P)) { let s = a; for (let k = a; k <= b; k++) if (k === b || B[k + 1] !== B[k]) { parts.push([s, k]); s = k + 1; } }
  for (const [a] of parts) { const r = P[a].row, o = rows.get(B[a]); if (!o) rows.set(B[a], [r, r]); else { o[0] = Math.min(o[0], r); o[1] = Math.max(o[1], r); } }
  for (const [a, b] of parts) { const id = B[a], T = ringOf(P[a].tier === 'U'), [r0, r1] = rows.get(id), first = P[a].row === r0, last = P[a].row === r1, len = (b - a + 1) * 0.5, keep = []; for (let k = a; k <= b; k++) if (k === a || k === b || Math.abs(P[k].yaw - P[k - 1].yaw) > 0.002 || Math.abs(P[k].yaw - P[k + 1].yaw) > 0.002) keep.push(k); if (keep.length === 1) keep.push(keep[0]);
    const base = pos.length / 3; keep.forEach((k, q) => { const p = P[k], ox = Math.sin(p.yaw), oz = Math.cos(p.yaw), n = P[k < b ? k + 1 : k], o = P[k < b ? k : Math.max(a, k - 1)]; let tx = n.x - o.x, tz = n.z - o.z, l = Math.hypot(tx, tz); if (l < 1e-6) { tx = oz; tz = -ox; l = 1; } const end = q === 0 ? -0.25 : q === keep.length - 1 ? 0.25 : 0, x = p.x + tx / l * end, z = p.z + tz / l * end, along = (k - a) * 0.5 + 0.25 + end;
      for (const [d, h] of [[-0.62, -0.62], [0.38, 0.38]]) { pos.push(x + ox * d * T.depth, p.floorY + LIFT + h * T.rise, z + oz * d * T.depth); edge.push(along, len - along, first ? (d < 0 ? 0 : T.depth) : 99, last ? (d < 0 ? T.depth : 0) : 99); blk.push(id); } });
    for (let q = 0; q + 1 < keep.length; q++) { const v = base + q * 2; idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } }
  return { position: new Float32Array(pos), edge: new Float32Array(edge), block: new Float32Array(blk), index: new Uint32Array(idx) };
}
export function createAreas(m) {
  const N = m.blocks.length, G = areaGeometry(m), g = new THREE.BufferGeometry(), root = new THREE.Group(), state = Array.from({ length: N }, () => new THREE.Vector4(0, 0, 0, 0)), common = { uB: { value: state }, uShow: { value: 0 }, uNight: { value: 0 }, uEx: { value: 1 }, uSolid: { value: 0 } };
  g.setAttribute('position', new THREE.BufferAttribute(G.position, 3)); g.setAttribute('aE', new THREE.BufferAttribute(G.edge, 4)); g.setAttribute('aB', new THREE.BufferAttribute(G.block, 1)); g.setIndex(new THREE.BufferAttribute(G.index, 1)); g.computeBoundingSphere();
  const opt = { transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, uniforms: common };
  const surface = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...opt, vertexShader: `uniform vec4 uB[${N}]; attribute vec4 aE; attribute float aB; varying vec4 vE; varying vec3 vP; flat varying vec4 vS; void main(){ vE = aE; vP = position; vS = uB[int(aB + 0.5)]; gl_Position = vS.y < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uShow, uNight, uEx, uSolid; varying vec4 vE; varying vec3 vP; flat varying vec4 vS;
      void main(){ float lv = vS.x; bool split = lv > 2.5 && lv < 3.5, none = lv > 3.5; vec3 c = none ? vec3(0.050, 0.056, 0.072) : split ? vec3(0.20, 0.36, 0.72) : vec3(0.030, 0.225, 0.84); float a = none ? 0.66 : split ? 0.62 : 0.54;
        if (split || none) { float s = abs(fract((vP.x + vP.z + vP.y * 1.7) / 2.4) - 0.5) * 2.0, w = fwidth((vP.x + vP.z + vP.y * 1.7) / 2.4) * 2.0; a *= mix(split ? 0.25 : 0.72, 1.0, smoothstep(0.5 - w, 0.5 + w, s)); }   /* stripes: «free, but not together» is told without colour too */
        a = mix(a, a * 0.55 + 0.45, uSolid * (split ? 0.35 : 1.0)); a = mix(a, 0.90, max(vS.z, vS.w)); c = mix(c, none ? vec3(0.09, 0.10, 0.13) : vec3(0.075, 0.40, 1.0), vS.z); c = mix(c, vec3(0.90, 0.50, 0.035), vS.w * (1.0 - vS.z * 0.25));
        vec4 q = vE / max(fwidth(vE), vec4(1e-4)); float d = min(min(q.x, q.y), min(q.z, q.w)), rim = 1.0 - smoothstep(0.9 + vS.z * 1.1, 1.9 + vS.z * 1.1, d); float hot = max(vS.z, vS.w); c = mix(c, vec3(0.90, 0.95, 1.0), rim * (0.78 + 0.22 * hot)); a = max(a, rim * (0.70 + 0.28 * hot)); gl_FragColor = vec4(c * uEx * mix(1.0, 0.55, uNight), a * vS.y * uShow); }` }));
  surface.name = 'NX_AREAS'; surface.renderOrder = 20; surface.matrixAutoUpdate = false; surface.frustumCulled = false; root.add(surface); root.visible = false;
  let kind = 'none', hot = null; const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hits = [];
  const same = (b, q) => q && (q.kind === 'stand' ? b.sector === q.sector : q.kind === 'ring' ? b.sector === q.sector && b.tier === q.tier : q.kind === 'block' && b.id === q.id);
  return { root, surface, common, get kind() { return kind; },
    /** @param o { kind: 'none'|'stand'|'ring'|'block', sector, tier, levels, chosen: Set of blocks } what can be pointed at now */
    set(o) { kind = o.kind; hot = null; for (const b of m.blocks) { const on = kind === 'stand' || (kind === 'ring' && b.sector === o.sector) || (kind === 'block' && b.sector === o.sector && b.tier === o.tier); state[b.id].set(LEVELS.indexOf(o.levels?.[b.id] ?? 'mid'), on ? 1 : 0, 0, kind === 'block' && o.chosen?.has(b.id) ? 1 : 0); } common.uSolid.value = kind === 'block' ? 1 : 0; },   /* blocks: denser, the letters made by the seats must not fight with the numbers */
    levels(L, chosen) { for (const b of m.blocks) { state[b.id].x = LEVELS.indexOf(L[b.id] ?? 'mid'); state[b.id].w = kind === 'block' && chosen?.has(b.id) ? 1 : 0; } },
    hover(q) { const k = q ? `${q.kind}${q.sector}${q.tier}${q.id}` : null; if (k === hot) return false; hot = k; for (const b of m.blocks) state[b.id].z = state[b.id].y > 0 && same(b, q) ? 1 : 0; return true; },
    /** nearest area under a point of the screen; `slack` pixels around it for a finger and for the stairs in between */
    pick(camera, W, H, px, py, slack) { const tries = [[0, 0]]; for (const r of [slack * 0.5, slack]) for (let k = 0; k < 8; k++) tries.push([Math.cos(k * Math.PI / 4) * r, Math.sin(k * Math.PI / 4) * r]); for (const [dx, dy] of tries) { ndc.set((px + dx) / W * 2 - 1, 1 - (py + dy) / H * 2); ray.setFromCamera(ndc, camera); hits.length = 0; surface.raycast(ray, hits); hits.sort((a, b) => a.distance - b.distance); for (const h of hits) { const id = G.block[h.face.a]; if (state[id].y > 0) return m.blocks[id]; } } return null; },
    dispose() { g.dispose(); surface.material.dispose(); } };
}
