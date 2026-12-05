// V4 professional web export: dedup, prune, weld, MikkTSpace tangents, then Meshopt compression WITHOUT position quantization
// (the viewer reads local vertex positions for façade UV projection and urban batching, which must stay float32 in world units).
import {NodeIO} from '@gltf-transform/core';
import {EXTMeshoptCompression, KHRMeshQuantization, KHRONOS_EXTENSIONS} from '@gltf-transform/extensions';
import {dedup, prune, weld, unweld, tangents, getBounds} from '@gltf-transform/functions';
import {MeshoptDecoder, MeshoptEncoder} from 'meshoptimizer';
import {generateTangents} from 'mikktspace';
import {resolve, basename} from 'node:path';
import {copyFile} from 'node:fs/promises';
import sharp from 'sharp';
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

// V7 payload diet. (1) packed ORM maps carry smooth data (AO, roughness): 512 px is enough on a tiled surface; (2) every JPEG is re-encoded with mozjpeg q78,
// the 384 px façade atlases (opaque PNG) are palettised; (3) the baked vertex AO is stored as normalised 8 bit instead of float32 (the viewer reads only R).
const stats = {textures: {before: 0, after: 0}, colorAttributes: 0};
for (const texture of doc.getRoot().listTextures()) {
  const input = Buffer.from(texture.getImage()); stats.textures.before += input.byteLength;
  const meta = await sharp(input).metadata(), name = texture.getName();
  let pipeline = sharp(input);
  if (/_orm$/.test(name) && meta.width > 512) pipeline = pipeline.resize(512, 512, {kernel: 'lanczos3'});
  let out = input;
  if (texture.getMimeType() === 'image/jpeg' && !name.startsWith('pitch_')) out = await pipeline.jpeg({quality: 78, mozjpeg: true}).toBuffer();
  else if (texture.getMimeType() === 'image/jpeg') out = await pipeline.jpeg({quality: name === 'pitch_color' ? 86 : 80, mozjpeg: true}).toBuffer();
  else if (texture.getMimeType() === 'image/png' && !meta.hasAlpha && input.byteLength > 20000) out = await pipeline.png({palette: true, quality: 88, effort: 8, colours: 256}).toBuffer();
  if (out.byteLength < input.byteLength) texture.setImage(new Uint8Array(out));
  stats.textures.after += texture.getImage().byteLength;
}
for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
  const color = prim.getAttribute('COLOR_0');
  if (color && (color.getComponentType() === 5126 || (color.getComponentType() === 5123 && color.getNormalized()))) {   // float32 or normalised uint16 (Blender 4.5 writes the latter) -> normalised uint8
    const n = color.getCount(), src = color.getArray(), size = color.getElementSize(), out = new Uint8Array(n * 4), scale = color.getComponentType() === 5123 ? 1 / 65535 : 1;
    for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) out[i * 4 + k] = Math.round(Math.min(1, Math.max(0, k < size ? src[i * size + k] * scale : 1)) * 255); }
    prim.setAttribute('COLOR_0', doc.createAccessor().setType('VEC4').setArray(out).setNormalized(true).setBuffer(color.getBuffer())); stats.colorAttributes++;
  }
}
await doc.transform(prune({keepSolidTextures: true}), unweld(), tangents({generateTangents}), weld());
// V9 payload: the building pilot is far from the camera (LOD0 >= 150 m of facade detail at most): its tiny atlas normal map is shaded with screen-space derivatives (three.js does this when no TANGENT is present), which saves 4 B per vertex
let tangentsDropped = 0;
for (const node of doc.getRoot().listNodes()) {
  if (!/^URB_pilot_/.test(node.getName()) || !node.getMesh()) continue;
  for (const prim of node.getMesh().listPrimitives()) { const t = prim.getAttribute('TANGENT'); if (t) { prim.setAttribute('TANGENT', null); tangentsDropped++; } }
}
await doc.transform(prune({keepSolidTextures: true}));
stats.pilotTangentsDropped = tangentsDropped;
// the meshopt FILTER mode stores normals/tangents/UVs as normalised integers: glTF requires KHR_mesh_quantization to be declared for that (glTF-Validator flagged it, V9)
doc.createExtension(KHRMeshQuantization).setRequired(true);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method: EXTMeshoptCompression.EncoderMethod.FILTER});
await io.write(output, doc);
const after = getBounds((await io.read(output)).getRoot().listScenes()[0]);
const err = Math.max(...before.min.map((v, i) => Math.abs(v - after.min[i])), ...before.max.map((v, i) => Math.abs(v - after.max[i])));
if (err > 0.05) throw Error(`Scene bounds moved ${err.toFixed(3)} m`);
await copyFile(output, resolve('public', basename(output)));
console.log(JSON.stringify({output, boundsError: err, ...stats}));
