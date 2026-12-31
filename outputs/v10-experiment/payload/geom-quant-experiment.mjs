// Usage: node geom-quant-experiment.mjs <in.glb> <outDir> <posBits> <uvBits> [label]
// Experiment on a COPY: POSITION / TEXCOORD_0 stay float32 (viewer code unchanged: it reads local positions in metres) but the low mantissa bits are zeroed (round-to-nearest) so that the
// meshopt vertex codec + gzip find long zero runs.  Re-encoded with the SAME options as scripts/optimize-v4.mjs (meshopt FILTER, KHR_mesh_quantization).  posBits/uvBits = kept mantissa bits (23 = lossless).
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {mkdirSync, statSync, readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
const req = createRequire('/Users/valerio/Desktop/Iacovone/01-Repository/Iacovone-Stadium-V4/outputs/iacovone-viewer/package.json');
const {NodeIO} = req('@gltf-transform/core'), {EXTMeshoptCompression, KHRMeshQuantization, KHRONOS_EXTENSIONS} = req('@gltf-transform/extensions'), {MeshoptDecoder, MeshoptEncoder} = req('meshoptimizer');
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const [inp, outDir, pb, ub] = [resolve(process.argv[2]), resolve(process.argv[3]), +process.argv[4], +process.argv[5]]; mkdirSync(outDir, {recursive: true});
const io = new NodeIO().registerExtensions([...KHRONOS_EXTENSIONS, EXTMeshoptCompression]).registerDependencies({'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder});
const doc = await io.read(inp);
const round = (arr, bits) => { if (bits >= 23) return 0; const u = new Uint32Array(arr.buffer, arr.byteOffset, arr.length), drop = 23 - bits, half = 1 << (drop - 1), mask = ~((1 << drop) - 1) >>> 0; let maxErr = 0; for (let i = 0; i < u.length; i++) { const o = arr[i]; if (!Number.isFinite(o) || o === 0) continue; u[i] = ((u[i] + half) & mask) >>> 0; maxErr = Math.max(maxErr, Math.abs(arr[i] - o)); } return maxErr; };
let posErr = 0, uvErr = 0, uvTexel = 0, seen = new Set();
for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) {
  const pos = p.getAttribute('POSITION'); if (!seen.has(pos)) { seen.add(pos); posErr = Math.max(posErr, round(pos.getArray(), pb)); }
  const uv = p.getAttribute('TEXCOORD_0'); if (uv && uv.getComponentType() === 5126 && !seen.has(uv)) { seen.add(uv); const e = round(uv.getArray(), ub); uvErr = Math.max(uvErr, e); uvTexel = Math.max(uvTexel, e * 1024); }
}
doc.createExtension(KHRMeshQuantization).setRequired(true);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method: EXTMeshoptCompression.EncoderMethod.FILTER});
const out = `${outDir}/${process.argv[6] ?? `pos${pb}_uv${ub}`}.glb`; await io.write(out, doc);
const buf = readFileSync(out);
console.log(JSON.stringify({out, posBits: pb, uvBits: ub, bytes: statSync(out).size, gzip9: gzipSync(buf, {level: 9}).length, maxPosErr_m: +posErr.toFixed(5), maxUvErr: +uvErr.toExponential(2), maxUvErr_texels_at_1024: +uvTexel.toFixed(3)}));
