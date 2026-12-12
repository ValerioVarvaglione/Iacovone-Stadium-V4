// R3 ASSET: byte attribution of a GLB per node / v6_group / v7_category / material / texture. READ-ONLY on the GLB.
// Usage: node scripts/v10r3-asset/glb-breakdown.mjs <in.glb> <out.json>     (the FIRST argument is the INPUT; the output path is the SECOND and must end with .json)
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder } from 'meshoptimizer';
import { writeFile, stat } from 'node:fs/promises'; import { resolve } from 'node:path';
const [inp, out] = process.argv.slice(2);
if (!inp || !/\.glb$/.test(inp) || !out || !/\.json$/.test(out)) { console.error('usage: glb-breakdown.mjs <in.glb> <out.json>'); process.exit(2); }
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(resolve(inp)), root = doc.getRoot();
const accBytes = a => a ? a.getArray().byteLength : 0;
const rows = [], seenAcc = new Set(), texOwners = new Map();
for (const node of root.listNodes()) {
  const mesh = node.getMesh(); if (!mesh) continue;
  let geo = 0, tris = 0; const mats = new Set();
  for (const p of mesh.listPrimitives()) {
    for (const a of [p.getIndices(), ...p.listAttributes()]) if (a && !seenAcc.has(a)) { seenAcc.add(a); geo += accBytes(a); }
    tris += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
    if (p.getMaterial()) mats.add(p.getMaterial());
  }
  const ex = { ...(mesh.getExtras() || {}), ...(node.getExtras() || {}) };
  rows.push({ name: node.getName(), geoRaw: geo, tris: Math.round(tris), group: ex.v6_group ?? null, category: ex.v7_category ?? null, materials: [...mats].map(m => m.getName()) });
  for (const m of mats) for (const t of [m.getBaseColorTexture(), m.getNormalTexture(), m.getMetallicRoughnessTexture(), m.getOcclusionTexture(), m.getEmissiveTexture()]) if (t) { if (!texOwners.has(t)) texOwners.set(t, new Set()); texOwners.get(t).add(node.getName()); }
}
const tex = root.listTextures().map(t => ({ name: t.getName(), mime: t.getMimeType(), size: t.getSize(), bytes: t.getImage().byteLength, users: [...(texOwners.get(t) ?? [])].length, owners: [...(texOwners.get(t) ?? [])].slice(0, 6) }));
const sum = (arr, k) => arr.reduce((s, r) => s + r[k], 0);
const by = key => { const m = {}; for (const r of rows) { const k = r[key] ?? '(none)'; m[k] ??= { nodes: 0, geoRaw: 0, tris: 0 }; m[k].nodes++; m[k].geoRaw += r.geoRaw; m[k].tris += r.tris; } return m; };
const res = { file: inp, fileBytes: (await stat(inp)).size, textureBytes: sum(tex, 'bytes'), geometryRaw: sum(rows, 'geoRaw'), byGroup: by('group'), byCategory: by('category'), nodes: rows, textures: tex };
await writeFile(resolve(out), JSON.stringify(res, null, 1));
console.log(JSON.stringify({ fileBytes: res.fileBytes, textureBytes: res.textureBytes, geometryRaw: res.geometryRaw, byGroup: res.byGroup, byCategory: res.byCategory }, null, 1));
