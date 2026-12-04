// V4 professional web export: dedup, prune, weld, MikkTSpace tangents, then Meshopt compression WITHOUT position quantization
// (the viewer reads local vertex positions for façade UV projection and urban batching, which must stay float32 in world units).
import {NodeIO} from '@gltf-transform/core';
import {EXTMeshoptCompression, KHRONOS_EXTENSIONS} from '@gltf-transform/extensions';
import {dedup, prune, weld, unweld, tangents, getBounds} from '@gltf-transform/functions';
import {MeshoptDecoder, MeshoptEncoder} from 'meshoptimizer';
import {generateTangents} from 'mikktspace';
import {resolve, basename} from 'node:path';
import {copyFile} from 'node:fs/promises';
const [source, output] = [resolve(process.argv[2]), resolve(process.argv[3])];
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions([...KHRONOS_EXTENSIONS, EXTMeshoptCompression])
  .registerDependencies({'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder});
const doc = await io.read(source);
const before = getBounds(doc.getRoot().listScenes()[0]);
for (const material of doc.getRoot().listMaterials()) {            // the ORM texture packs occlusion (R), roughness (G), metalness (B): reuse it as the occlusion map
  const mr = material.getMetallicRoughnessTexture();
  if (mr && material.getExtras()?.v6_pbr && !material.getOcclusionTexture()) { material.setOcclusionTexture(mr); material.setOcclusionStrength(1); }
}
// prune() would treat the nearly uniform ORM maps (grass roughness) as "solid", delete them and bake roughness 0: keep solid textures, then drop only the tiny flat normal placeholders (< 1 KB PNG)
await doc.transform(dedup(), prune({keepSolidTextures: true}));
for (const material of doc.getRoot().listMaterials()) { const n = material.getNormalTexture(); if (n && !material.getExtras()?.v6_pbr && n.getImage().byteLength < 1000) material.setNormalTexture(null); }
await doc.transform(prune({keepSolidTextures: true}), unweld(), tangents({generateTangents}), weld());
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method: EXTMeshoptCompression.EncoderMethod.FILTER});
await io.write(output, doc);
const after = getBounds((await io.read(output)).getRoot().listScenes()[0]);
const err = Math.max(...before.min.map((v, i) => Math.abs(v - after.min[i])), ...before.max.map((v, i) => Math.abs(v - after.max[i])));
if (err > 0.05) throw Error(`Scene bounds moved ${err.toFixed(3)} m`);
await copyFile(output, resolve('public', basename(output)));
console.log(JSON.stringify({output, boundsError: err}));
