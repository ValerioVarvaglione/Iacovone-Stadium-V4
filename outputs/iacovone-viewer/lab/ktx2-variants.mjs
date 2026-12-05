// V9 asset pipeline experiment: re-encode the textures of the shipped web GLB as KTX2 (Basis Universal) and compare with the baseline.
// Variants:  etc1s-all (every texture ETC1S, smallest)  ·  uastc-normals (normal maps UASTC, the rest ETC1S: the usual quality compromise)
// Usage: node ktx2-variants.mjs   -> lab/out/<variant>.glb + ../docs/v9/asset-pipeline.json
// Nothing here ships: the production GLB stays the baseline unless the report + the browser comparison justify switching.
import { mkdir, writeFile, stat } from 'node:fs/promises';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
const { ktx2 } = await import('ktx2-encoder/gltf-transform');
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const SRC = new URL('../public/iacovone-v4-professional-web.glb', import.meta.url).pathname;
const OUT = new URL('./out/', import.meta.url).pathname; await mkdir(OUT, { recursive: true });
const io = () => new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const imageDecoder = async buffer => { const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data: new Uint8Array(data), width: info.width, height: info.height }; };
const mip = n => 4 / 3;
const gpuBytes = (doc, ktx) => doc.getRoot().listTextures().reduce((t, tex) => { const [w, h] = tex.getSize() ?? [0, 0]; return t + w * h * (ktx ? 1 : 4) * mip(); }, 0);   // RGBA8 vs 8 bpp block format (ASTC 4x4 / BC7), both with a full mip chain
const textureBytes = doc => doc.getRoot().listTextures().reduce((t, tex) => t + tex.getImage().byteLength, 0);

const base = await io().read(SRC);
const report = { source: 'public/iacovone-v4-professional-web.glb', encoder: 'ktx2-encoder (basis_universal wasm)', variants: {} };
const baseFile = (await stat(SRC)).size;
report.baseline = { fileBytes: baseFile, textureCount: base.getRoot().listTextures().length, textureBytes: textureBytes(base), estimatedGpuBytes: Math.round(gpuBytes(base, false)) };

const VARIANTS = {
  'etc1s-all': async doc => doc.transform(ktx2({ isUASTC: false, qualityLevel: 160, generateMipmap: true, imageDecoder, slots: /./ })),
  'uastc-normals': async doc => {
    await doc.transform(ktx2({ isUASTC: true, uastcLDRQualityLevel: 1, isNormalMap: true, generateMipmap: true, imageDecoder, slots: /^normalTexture$/ }));
    await doc.transform(ktx2({ isUASTC: false, qualityLevel: 160, generateMipmap: true, imageDecoder, slots: /^(?!normalTexture$)/ }));
  },
};
for (const [name, apply] of Object.entries(VARIANTS)) {
  const t0 = Date.now(); const doc = await io().read(SRC);
  await apply(doc);
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  const file = `${OUT}${name}.glb`; await io().write(file, doc);
  const size = (await stat(file)).size;
  const mimes = {}; for (const t of doc.getRoot().listTextures()) mimes[t.getMimeType()] = (mimes[t.getMimeType()] ?? 0) + 1;
  report.variants[name] = { file: `lab/out/${name}.glb`, fileBytes: size, deltaFileBytes: size - baseFile, textureBytes: textureBytes(doc), estimatedGpuBytes: Math.round(gpuBytes(doc, true)), mimeTypes: mimes, encodeSeconds: +((Date.now() - t0) / 1000).toFixed(1) };
  console.log(name, JSON.stringify(report.variants[name]));
}
await writeFile(new URL('../../../docs/v9/asset-pipeline.json', import.meta.url).pathname, JSON.stringify(report, null, 2));
console.log('baseline', JSON.stringify(report.baseline));
