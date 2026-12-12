// R2 BAKING: bytes of the sample inside a GLB (geometry bufferViews of the V10BK*/geo nodes + images), straight from the container.  node sample-bytes.mjs <glb> [nodeNameRegex]
import {readFileSync} from 'node:fs';
const buf = readFileSync(process.argv[2]), rx = new RegExp(process.argv[3] ?? '^V10BK'); const jl = buf.readUInt32LE(12), J = JSON.parse(buf.slice(20, 20 + jl).toString());
const bv = i => J.bufferViews[i].extensions?.EXT_meshopt_compression?.byteLength ?? J.bufferViews[i].byteLength, seen = new Set(), out = {nodes: [], geometry_bytes: 0, tris: 0, verts: 0};
for (const n of J.nodes) if (n.mesh != null && rx.test(n.name ?? '')) for (const p of J.meshes[n.mesh].primitives) {
  const acc = [...Object.values(p.attributes), p.indices].filter(x => x != null); let b = 0; for (const a of acc) { const v = J.accessors[a].bufferView; if (!seen.has(v)) { seen.add(v); b += bv(v); } }
  out.geometry_bytes += b; out.tris += J.accessors[p.indices].count / 3; out.verts += J.accessors[p.attributes.POSITION].count; out.nodes.push({name: n.name, bytes: b});
}
out.images = (J.images ?? []).map((im, i) => ({i, name: im.name, mime: im.mimeType, bytes: bv(im.bufferView)})).filter(x => /v10bk|lm_/.test(x.name ?? ''));
out.file_bytes = buf.length; console.log(JSON.stringify(out));
