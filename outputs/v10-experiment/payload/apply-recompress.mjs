// Usage: node apply-recompress.mjs <in.glb> <out.glb> <imgOutDir> [--png2jpeg=92] [--pos=15 --uv=17]
// Builds a COPY of the GLB with (a) every opaque PNG >= 20 kB re-encoded as mozjpeg JPEG (4:4:4) at the given quality (mimeType switched to image/jpeg: no extension needed, any GLTFLoader/browser reads it),
// (b) optional float mantissa rounding of POSITION/TEXCOORD_0 (see geom-quant-experiment.mjs). Same meshopt options as scripts/optimize-v4.mjs. The recompressed images are saved to <imgOutDir> for tex-measure.py.
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {mkdirSync, writeFileSync, statSync, readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
const req = createRequire('/Users/valerio/Desktop/Iacovone/01-Repository/Iacovone-Stadium-V4/outputs/iacovone-viewer/package.json');
const {NodeIO} = req('@gltf-transform/core'), {EXTMeshoptCompression, KHRMeshQuantization, KHRONOS_EXTENSIONS} = req('@gltf-transform/extensions'), {MeshoptDecoder, MeshoptEncoder} = req('meshoptimizer'), sharp = req('sharp');
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const [inp, outp, imgDir] = process.argv.slice(2, 5).map(p => resolve(p)); const opt = Object.fromEntries(process.argv.slice(5).map(a => a.replace(/^--/, '').split('=')));
mkdirSync(imgDir, {recursive: true});
const io = new NodeIO().registerExtensions([...KHRONOS_EXTENSIONS, EXTMeshoptCompression]).registerDependencies({'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder});
const doc = await io.read(inp), log = {};
if (opt.png2jpeg) for (const t of doc.getRoot().listTextures()) {
  const img = Buffer.from(t.getImage()), meta = await sharp(img).metadata();
  if (t.getMimeType() !== 'image/png' || img.length < 20000 || /normal/i.test(t.getName())) continue;   // normal maps are never moved to a lossy codec here
  if (meta.hasAlpha) { const st = await sharp(img).stats(); if (st.channels[st.channels.length - 1].min < 255) continue; }   // alpha present but fully opaque (all materials are alphaMode OPAQUE): safe to drop
  const out = await sharp(img).removeAlpha().jpeg({quality: +opt.png2jpeg, mozjpeg: true, chromaSubsampling: '4:4:4'}).toBuffer();
  if (out.length >= img.length) continue;
  t.setImage(new Uint8Array(out)).setMimeType('image/jpeg'); writeFileSync(`${imgDir}/${t.getName()}.jpg`, out); log[t.getName()] = [img.length, out.length];
}
const round = (arr, bits) => { const u = new Uint32Array(arr.buffer, arr.byteOffset, arr.length), drop = 23 - bits, half = 1 << (drop - 1), mask = ~((1 << drop) - 1) >>> 0; for (let i = 0; i < u.length; i++) if (Number.isFinite(arr[i]) && arr[i] !== 0) u[i] = ((u[i] + half) & mask) >>> 0; };
if (opt.pos || opt.uv) { const seen = new Set(); for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { const a = p.getAttribute('POSITION'), u = p.getAttribute('TEXCOORD_0'); if (opt.pos && !seen.has(a)) { seen.add(a); round(a.getArray(), +opt.pos); } if (opt.uv && u && u.getComponentType() === 5126 && !seen.has(u)) { seen.add(u); round(u.getArray(), +opt.uv); } } }
doc.createExtension(KHRMeshQuantization).setRequired(true);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method: EXTMeshoptCompression.EncoderMethod.FILTER});
await io.write(outp, doc);
console.log(JSON.stringify({out: outp, opt, bytes: statSync(outp).size, gzip9: gzipSync(readFileSync(outp), {level: 9}).length, recompressed: Object.keys(log).length, imagesBefore: Object.values(log).reduce((s, x) => s + x[0], 0), imagesAfter: Object.values(log).reduce((s, x) => s + x[1], 0)}));
