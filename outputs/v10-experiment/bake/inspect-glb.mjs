// R2 BAKING: dump the V10BK node, its attributes, material slots and textures (mime, bytes, px) of a GLB.  node inspect-glb.mjs <glb>   (run from outputs/iacovone-viewer: needs its node_modules)
import {core, ext, meshopt, sharp} from './deps.mjs'; import {resolve} from 'node:path';
const {NodeIO} = core, {EXTMeshoptCompression, KHRONOS_EXTENSIONS} = ext, {MeshoptDecoder} = meshopt;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions([...KHRONOS_EXTENSIONS, EXTMeshoptCompression]).registerDependencies({'meshopt.decoder': MeshoptDecoder});
const doc = await io.read(resolve(process.argv[2])); const out = {nodes: [], textures: []};
for (const n of doc.getRoot().listNodes()) if (/^V10BK/.test(n.getName()) && n.getMesh()) for (const p of n.getMesh().listPrimitives()) {
  const m = p.getMaterial(); const slot = (t, info) => t ? {name: t.getName(), texCoord: info.getTexCoord()} : null;
  out.nodes.push({name: n.getName(), tris: p.getIndices().getCount() / 3, verts: p.getAttribute('POSITION').getCount(), attrs: p.listSemantics(), material: m.getName(), extras: m.getExtras(),
    base: slot(m.getBaseColorTexture(), m.getBaseColorTextureInfo()), normal: slot(m.getNormalTexture(), m.getNormalTextureInfo()), orm: slot(m.getMetallicRoughnessTexture(), m.getMetallicRoughnessTextureInfo()),
    occlusion: slot(m.getOcclusionTexture(), m.getOcclusionTextureInfo()), emissive: slot(m.getEmissiveTexture(), m.getEmissiveTextureInfo()), emissiveFactor: m.getEmissiveFactor(), metallicFactor: m.getMetallicFactor(), roughnessFactor: m.getRoughnessFactor()});
}
for (const t of doc.getRoot().listTextures()) if (/v10bk|^V10BK|^atlas_|^lm_/i.test(t.getName())) { const b = Buffer.from(t.getImage()); const md = await sharp(b).metadata(); out.textures.push({name: t.getName(), mime: t.getMimeType(), bytes: b.length, w: md.width, h: md.height, channels: md.channels, hasAlpha: md.hasAlpha, palette: md.paletteBitDepth ?? null}); }
console.log(JSON.stringify(out, null, 1));
