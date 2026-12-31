// R2 BAKING: post-step of build.sh (stage23).  optimize-v4.mjs palettises opaque PNGs > 20 KB to 256 colours and downsizes "*_orm" to 512 px: that wrecks a baked normal map and its AO.
// This step puts the intended encodings back into the GLB (textures named v10bk_*) and zeroes emissiveFactor (the lightmap rides in the emissive slot only to keep TEXCOORD_1).
// It is the stand-in for the patch proposed in BAKING.md (exempt names starting with "v10bk_" in optimize-v4.mjs).  Usage: node finalize-glb.mjs <in-web.glb> <out-web.glb> [normalQ=92 colorQ=85 ormQ=85]
import {core, ext, meshopt} from './deps.mjs'; import {readFileSync, writeFileSync, copyFileSync} from 'node:fs'; import {resolve} from 'node:path'; import {sharp} from './deps.mjs';
const {NodeIO} = core, {EXTMeshoptCompression, KHRONOS_EXTENSIONS} = ext, {MeshoptDecoder, MeshoptEncoder} = meshopt;
const ROOT = '/Users/valerio/Desktop/Iacovone/01-Repository/Iacovone-Stadium-V4/', ENC = ROOT + 'work/v10/exp/bake/enc/', [inp, outp] = [resolve(process.argv[2]), resolve(process.argv[3])];
const PICK = {v10bk_color: 'v10bk_color.jpeg-q85-444.jpeg', v10bk_normal: 'v10bk_normal.jpeg-q92-444.jpeg', v10bk_orm: 'v10bk_orm.jpeg-q85-444.jpeg'};
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions([...KHRONOS_EXTENSIONS, EXTMeshoptCompression]).registerDependencies({'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder});
const doc = await io.read(inp); const rep = [];
for (const t of doc.getRoot().listTextures()) {
  const n = t.getName(); if (!PICK[n]) continue;
  const before = t.getImage().byteLength; const buf = readFileSync(ENC + PICK[n]); t.setImage(new Uint8Array(buf)).setMimeType('image/jpeg'); rep.push({texture: n, before, after: buf.length});
}
for (const m of doc.getRoot().listMaterials()) if (m.getName() === 'V10BK_atlas_mat') m.setEmissiveFactor([0, 0, 0]);
doc.getRoot().listExtensionsUsed().filter(e => e.extensionName === 'EXT_meshopt_compression').forEach(e => e.setEncoderOptions({method: EXTMeshoptCompression.EncoderMethod.FILTER}));
await io.write(outp, doc); copyFileSync(outp, ROOT + 'outputs/iacovone-viewer/public/v10/r2-bake-web.glb');
console.log(JSON.stringify({replaced: rep, out: outp}));
