// Usage: node glb-audit.mjs <file.glb> [out.json]   -- per mesh / material / texture audit of a (meshopt) GLB, decoded in memory.
import {createRequire} from 'node:module';
import {resolve, basename} from 'node:path';
import {writeFileSync, statSync} from 'node:fs';
import {gzipSync, brotliCompressSync, constants} from 'node:zlib';
import {rawBreakdown} from './glb-raw.mjs';
const VIEWER = '/Users/valerio/Desktop/Iacovone/01-Repository/Iacovone-Stadium-V4/outputs/iacovone-viewer/';
const req = createRequire(VIEWER + 'package.json');
const {NodeIO} = req('@gltf-transform/core'), {EXTMeshoptCompression, KHRONOS_EXTENSIONS} = req('@gltf-transform/extensions'), {MeshoptDecoder} = req('meshoptimizer'), sharp = req('sharp');
await MeshoptDecoder.ready;
const file = resolve(process.argv[2]);
const io = new NodeIO().registerExtensions([...KHRONOS_EXTENSIONS, EXTMeshoptCompression]).registerDependencies({'meshopt.decoder': MeshoptDecoder});
const doc = await io.read(file), root = doc.getRoot();
const CT = {5120: 'i8', 5121: 'u8', 5122: 'i16', 5123: 'u16', 5125: 'u32', 5126: 'f32'};
const fmt = a => `${a.getType()}/${CT[a.getComponentType()]}${a.getNormalized() ? 'n' : ''}`;
// texture usage by material slot
const texUse = new Map();
const slots = {baseColorTexture: m => m.getBaseColorTexture(), normalTexture: m => m.getNormalTexture(), metallicRoughnessTexture: m => m.getMetallicRoughnessTexture(), occlusionTexture: m => m.getOcclusionTexture(), emissiveTexture: m => m.getEmissiveTexture()};
for (const m of root.listMaterials()) for (const [s, f] of Object.entries(slots)) { const t = f(m); if (t) { if (!texUse.has(t)) texUse.set(t, []); texUse.get(t).push(`${m.getName()}#${s}`); } }
const textures = [];
for (const t of root.listTextures()) {
  const img = Buffer.from(t.getImage()), meta = await sharp(img).metadata();
  const slotsUsed = [...new Set((texUse.get(t) ?? []).map(x => x.split('#')[1]))];
  textures.push({name: t.getName(), mime: t.getMimeType(), w: meta.width, h: meta.height, channels: meta.channels, bytes: img.length, gzip: gzipSync(img, {level: 9}).length, mats: (texUse.get(t) ?? []).length, slots: slotsUsed, usedBy: [...new Set((texUse.get(t) ?? []).map(x => x.split('#')[0]))].slice(0, 6), gpuMiB_rgba8_mips: +(meta.width * meta.height * 4 * 4 / 3 / 1048576).toFixed(2)});
}
// meshes
const nodesOf = new Map();
for (const n of root.listNodes()) if (n.getMesh()) nodesOf.set(n.getMesh(), (nodesOf.get(n.getMesh()) ?? 0) + 1);
const meshes = [], totals = {meshes: 0, prims: 0, verts: 0, tris: 0, instancedTris: 0, nodes: 0};
const attrAgg = {};
for (const mesh of root.listMeshes()) {
  let verts = 0, tris = 0; const fmts = {}, mats = new Set(); let uvr = null;
  for (const p of mesh.listPrimitives()) {
    const pos = p.getAttribute('POSITION'), idx = p.getIndices(); const v = pos.getCount(), t = (idx ? idx.getCount() : v) / 3; verts += v; tris += t;
    mats.add(p.getMaterial()?.getName() ?? '-');
    for (const s of p.listSemantics()) { const a = p.getAttribute(s); fmts[s] = fmt(a); const ag = attrAgg[s + ' ' + fmt(a)] ??= {prims: 0, verts: 0, bytesDecoded: 0}; ag.prims++; ag.verts += v; ag.bytesDecoded += a.getArray().byteLength; }
    if (p.getAttribute('TEXCOORD_0')) { const a = p.getAttribute('TEXCOORD_0'), arr = a.getArray(); let mx = 0; for (let i = 0; i < arr.length; i++) mx = Math.max(mx, Math.abs(arr[i])); uvr = Math.max(uvr ?? 0, mx * (a.getNormalized() ? 1 : 1)); }
  }
  const inst = nodesOf.get(mesh) ?? 0; totals.meshes++; totals.prims += mesh.listPrimitives().length; totals.verts += verts; totals.tris += tris; totals.nodes += inst; totals.instancedTris += tris * inst;
  meshes.push({name: mesh.getName(), prims: mesh.listPrimitives().length, verts, tris, nodes: inst, materials: [...mats], attrs: fmts});
}
const materials = root.listMaterials().map(m => ({name: m.getName(), alpha: m.getAlphaMode(), doubleSided: m.getDoubleSided(), tex: Object.fromEntries(Object.entries(slots).filter(([, f]) => f(m)).map(([s, f]) => [s, f(m).getName()])), extras: m.getExtras()}));
const raw = rawBreakdown(file);
const buf = Buffer.from(await import('node:fs').then(f => f.readFileSync(file)));
const out = {file: basename(file), bytes: statSync(file).size, gzip9: gzipSync(buf, {level: 9}).length, brotli: brotliCompressSync(buf, {params: {[constants.BROTLI_PARAM_QUALITY]: 9, [constants.BROTLI_PARAM_SIZE_HINT]: buf.length}}).length, raw, totals, attrAgg, nTextures: textures.length, texBytes: textures.reduce((t, x) => t + x.bytes, 0), gpuMiB_estimate: +textures.reduce((t, x) => t + x.gpuMiB_rgba8_mips, 0).toFixed(1), textures, materialsCount: materials.length, materials, meshes};
if (process.argv[3]) writeFileSync(resolve(process.argv[3]), JSON.stringify(out, null, 1));
const {meshes: _m, materials: _mm, textures: _t, ...summary} = out; console.log(JSON.stringify(summary, null, 1));
