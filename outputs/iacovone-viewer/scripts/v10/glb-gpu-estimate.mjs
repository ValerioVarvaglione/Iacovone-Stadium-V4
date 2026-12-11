// V10 experiment: static GLB payload and GPU-memory ESTIMATE (decoded texture bytes with mipmaps + geometry buffer bytes after meshopt decode). Not a GPU measurement.
// Usage: node scripts/v10/glb-gpu-estimate.mjs <out.json> <file.glb> ...
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder } from 'meshoptimizer';
import { writeFile, stat } from 'node:fs/promises'; import { basename, resolve } from 'node:path';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const [outArg, ...files] = process.argv.slice(2), res = [];
for (const f of files) {
  const d = await io.read(f), root = d.getRoot(); let texCompressed = 0, texDecoded = 0, texNoSize = 0; const texRows = [];
  for (const t of root.listTextures()) { const img = t.getImage(), sz = t.getSize(); texCompressed += img.byteLength; if (sz) { const b = sz[0] * sz[1] * 4 * 4 / 3; texDecoded += b; texRows.push([t.getName(), t.getMimeType(), sz[0], sz[1], img.byteLength, Math.round(b)]); } else texNoSize++; }
  const seen = new Set(); let geo = 0, tris = 0, prims = 0;
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) { prims++; for (const a of [p.getIndices(), ...p.listAttributes()]) if (a && !seen.has(a)) { seen.add(a); geo += a.getArray().byteLength; } tris += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3; }
  const mb = x => +(x / 1048576).toFixed(2);
  res.push({ file: basename(f), fileBytes: (await stat(f)).size, nodes: root.listNodes().length, meshes: root.listMeshes().length, primitives: prims, materials: root.listMaterials().length, textures: root.listTextures().length, trianglesInFile: Math.round(tris),
    textureCompressedMB: mb(texCompressed), textureDecodedMipMB_ESTIMATED: mb(texDecoded), texturesWithoutSize: texNoSize, geometryRawMB_ESTIMATED: mb(geo), gpuTexPlusGeoMB_ESTIMATED: mb(texDecoded + geo), top6Textures: texRows.sort((a, b) => b[5] - a[5]).slice(0, 6) });
}
await writeFile(resolve(outArg), JSON.stringify({ note: 'static estimate from the GLB only (no renderer-created textures: PMREM, shadow maps, procedural canvases)', results: res }, null, 1)); console.log(JSON.stringify(res.map(({ top6Textures, ...r }) => r), null, 1));
