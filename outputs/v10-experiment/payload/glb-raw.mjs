// Parse the GLB container directly (no decoding): bytes by role (images, meshopt-compressed attributes/indices, other), JSON size.
import {readFileSync} from 'node:fs';
export function parseGlb(path) {
  const b = readFileSync(path), jl = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + jl).toString('utf8'));
  const binOff = 20 + jl + 8, binLen = b.readUInt32LE(20 + jl);
  return {json, jsonBytes: jl, binBytes: binLen, total: b.length, bin: b.subarray(binOff, binOff + binLen)};
}
export function rawBreakdown(path) {
  const {json, jsonBytes, binBytes, total} = parseGlb(path);
  const bv = json.bufferViews ?? [], role = new Map();
  const bvBytes = i => bv[i].extensions?.EXT_meshopt_compression?.byteLength ?? bv[i].byteLength;
  (json.images ?? []).forEach(im => role.set(im.bufferView, 'image'));
  const attrBytes = {};                       // semantic -> bytes of the bufferView (compressed if meshopt)
  const seen = new Set();
  for (const mesh of json.meshes ?? []) for (const p of mesh.primitives) {
    for (const [sem, ai] of Object.entries(p.attributes)) { const v = json.accessors[ai].bufferView; if (v == null) continue; const k = sem + ':' + v; if (seen.has(k)) continue; seen.add(k); role.set(v, 'attr:' + sem.replace(/_\d+$/, m => m)); attrBytes[sem] = (attrBytes[sem] ?? 0) + bvBytes(v); }
    if (p.indices != null) { const v = json.accessors[p.indices].bufferView; if (!role.has(v)) role.set(v, 'indices'); }
  }
  const byRole = {images: 0, indices: 0, attributes: 0, other: 0};
  bv.forEach((_, i) => { const r = role.get(i); const n = bvBytes(i); if (r === 'image') byRole.images += n; else if (r === 'indices') byRole.indices += n; else if (r?.startsWith('attr:')) byRole.attributes += n; else byRole.other += n; });
  const attrTotals = {}; // recount per semantic without double counting shared views
  const sv = new Map();
  for (const mesh of json.meshes ?? []) for (const p of mesh.primitives) for (const [sem, ai] of Object.entries(p.attributes)) { const v = json.accessors[ai].bufferView; if (v != null) sv.set(v, sem); }
  for (const [v, sem] of sv) attrTotals[sem] = (attrTotals[sem] ?? 0) + bvBytes(v);
  return {total, jsonBytes, binBytes, bufferViews: bv.length, byRole, attrBytes: attrTotals, extensionsUsed: json.extensionsUsed, extensionsRequired: json.extensionsRequired};
}
