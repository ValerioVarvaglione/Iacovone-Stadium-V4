// V4 professional web export: dedup, prune, weld, MikkTSpace tangents, then Meshopt compression WITHOUT position quantization
// (the viewer reads local vertex positions for façade UV projection and urban batching, which must stay float32 in world units).
import {NodeIO} from '@gltf-transform/core';
import {EXTMeshoptCompression, KHRMeshQuantization, KHRONOS_EXTENSIONS} from '@gltf-transform/extensions';
import {dedup, prune, weld, unweld, tangents, getBounds} from '@gltf-transform/functions';
import {MeshoptDecoder, MeshoptEncoder} from 'meshoptimizer';
import {generateTangents} from 'mikktspace';
import {resolve, basename, dirname, join} from 'node:path';
import {copyFile, writeFile, mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import sharp from 'sharp';
import {splitDocument} from './v10r3-asset/split-lib.mjs';
// R3 (ASSET) options:  node scripts/optimize-v4.mjs <in.glb> <out.glb> [--legacy] [--no-p1] [--no-p2] [--split[=<dir>]] [--no-public-copy]
//   P1 (default on)  opaque PNG textures (alpha present but always 255, not normal maps) -> mozjpeg q95 4:4:4. docs/v10/r3/ASSET_MOBILE_FIRST.md: >= 41.6 dB PSNR on every file, was palettised 256-colour PNG (or untouched).
//   P2 (default on)  POSITION / TEXCOORD_0 float32 mantissa rounded to 15 / 17 bits (stays float32: the viewer is unchanged; coincident vertices stay identical). Max error 7.8 mm at 250 m.
//   --legacy         exactly the pre-R3 output (no P1, no P2)
//   --split[=dir]    ALSO write <dir>/<stem>-core|ground|context-web.glb + <stem>-manifest.json (+ manifest.json = latest) with size / gzip size / sha256 / priority; dir defaults to public/v10
const argv = process.argv.slice(2), flag = n => argv.includes(`--${n}`), valueOf = n => argv.find(a => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const [source, output] = argv.filter(a => !a.startsWith('--')).map(a => resolve(a));
const LEGACY = flag('legacy'), P1 = !LEGACY && !flag('no-p1'), P2 = !LEGACY && !flag('no-p2'), SPLIT = flag('split') || valueOf('split') !== undefined, SPLIT_DIR = resolve(valueOf('split') ?? 'public/v10');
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
const stats = {textures: {before: 0, after: 0}, colorAttributes: 0, pngToJpeg: [], mantissa: 0};
async function isOpaque(input, meta) { if (!meta.hasAlpha) return true; const st = await sharp(input).stats(); return st.channels[st.channels.length - 1].min === 255; }
for (const texture of doc.getRoot().listTextures()) {
  const input = Buffer.from(texture.getImage()); stats.textures.before += input.byteLength;
  const meta = await sharp(input).metadata(), name = texture.getName();
  let pipeline = sharp(input);
  if (/_orm$/.test(name) && meta.width > 512) pipeline = pipeline.resize(512, 512, {kernel: 'lanczos3'});
  let out = input;
  if (texture.getMimeType() === 'image/jpeg' && !name.startsWith('pitch_')) out = await pipeline.jpeg({quality: 78, mozjpeg: true}).toBuffer();
  else if (texture.getMimeType() === 'image/jpeg') out = await pipeline.jpeg({quality: name === 'pitch_color' ? 86 : 80, mozjpeg: true}).toBuffer();
  else if (texture.getMimeType() === 'image/png' && P1 && input.byteLength > 20000 && !/normal/i.test(name) && await isOpaque(input, meta)) {
    // R3 P1: the atlases / roofs / galvanised base are RGBA PNGs whose alpha is always 255 (every material is OPAQUE): mozjpeg q95 4:4:4 (PSNR 41.6-45.0 dB, SSIM 0.966-0.975 against the PNG)
    const jpeg = await sharp(input).removeAlpha().jpeg({quality: 95, mozjpeg: true, chromaSubsampling: '4:4:4'}).toBuffer();
    if (jpeg.byteLength < input.byteLength) { texture.setImage(new Uint8Array(jpeg)).setMimeType('image/jpeg'); stats.textures.after += jpeg.byteLength; stats.pngToJpeg.push([name, input.byteLength, jpeg.byteLength]); continue; }
  }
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
// R3 P2: mantissa rounding of the float32 vertex data (same format, fewer entropy bits: -0.94 MB raw / -0.57 MB gzip on V9, PAYLOAD_PLAN). Applied once per accessor.
if (P2) {
  const round = (arr, bits) => { const u = new Uint32Array(arr.buffer, arr.byteOffset, arr.length), drop = 23 - bits, half = 1 << (drop - 1), mask = ~((1 << drop) - 1) >>> 0; for (let i = 0; i < u.length; i++) if (Number.isFinite(arr[i]) && arr[i] !== 0) u[i] = ((u[i] + half) & mask) >>> 0; };
  const seen = new Set();
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION'), uv = prim.getAttribute('TEXCOORD_0');
    if (pos && pos.getComponentType() === 5126 && !seen.has(pos)) { seen.add(pos); round(pos.getArray(), 15); stats.mantissa++; }
    if (uv && uv.getComponentType() === 5126 && !seen.has(uv)) { seen.add(uv); round(uv.getArray(), 17); stats.mantissa++; }
  }
}
// R3 split: tiers are cut from the same final document, before the (single) meshopt extension is attached
let tierParts = null;
if (SPLIT) tierParts = await splitDocument(doc);
// the meshopt FILTER mode stores normals/tangents/UVs as normalised integers: glTF requires KHR_mesh_quantization to be declared for that (glTF-Validator flagged it, V9)
doc.createExtension(KHRMeshQuantization).setRequired(true);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method: EXTMeshoptCompression.EncoderMethod.FILTER});
await io.write(output, doc);
const after = getBounds((await io.read(output)).getRoot().listScenes()[0]);
const err = Math.max(...before.min.map((v, i) => Math.abs(v - after.min[i])), ...before.max.map((v, i) => Math.abs(v - after.max[i])));
if (err > 0.05) throw Error(`Scene bounds moved ${err.toFixed(3)} m`);
if (!flag('no-public-copy')) await copyFile(output, resolve('public', basename(output)));
const splitReport = [];
if (tierParts) {
  const stem = basename(output).replace(/-web\.glb$|\.glb$/, ''); await mkdir(SPLIT_DIR, {recursive: true});
  for (const part of tierParts) {
    part.doc.createExtension(KHRMeshQuantization).setRequired(true);
    part.doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method: EXTMeshoptCompression.EncoderMethod.FILTER});
    const bytes = Buffer.from(await io.writeBinary(part.doc)), file = `${stem}-${part.name}-web.glb`, sha = createHash('sha256').update(bytes).digest('hex');
    await writeFile(join(SPLIT_DIR, file), bytes);
    const textures = part.doc.getRoot().listTextures();
    splitReport.push({name: part.name, priority: part.priority, file, url: `${file}?v=${sha.slice(0, 8)}`, bytes: bytes.length, gzipBytes: gzipSync(bytes, {level: 9}).length, sha256: sha, meshNodes: part.nodes,
      textures: textures.length, textureBytes: textures.reduce((n, t) => n + t.getImage().byteLength, 0), sharedStubs: part.sharedStubs});
  }
  const manifest = {schema: 'iacovone-assets/1', model: stem, generated: new Date().toISOString(), options: {p1: P1, p2: P2}, source: {file: basename(output), bytes: (await import('node:fs')).statSync(output).size},
    parts: splitReport, totals: {bytes: splitReport.reduce((n, p) => n + p.bytes, 0), gzipBytes: splitReport.reduce((n, p) => n + p.gzipBytes, 0)},
    notes: 'core = stadium + forecourt + road mesh (gates the UI); ground and context are fetched at low priority after the core and adopted when the scene is idle. Textures of a later part named @shared/<name> are 4x4 stubs rebound to the core texture of the same name.'};
  await writeFile(join(SPLIT_DIR, `${stem}-manifest.json`), JSON.stringify(manifest, null, 1)); await writeFile(join(SPLIT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 1));
}
console.log(JSON.stringify({output, boundsError: err, options: {legacy: LEGACY, p1: P1, p2: P2}, ...stats, pngToJpeg: stats.pngToJpeg.length, split: splitReport.map(({name, bytes, gzipBytes, textureBytes}) => ({name, bytes, gzipBytes, textureBytes}))}));
