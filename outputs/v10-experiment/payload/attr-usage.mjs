// Usage: node attr-usage.mjs <file.glb> [out.json]
// For every primitive: which vertex attributes can the viewer actually use?  Compressed bytes (bufferView byteLength inside the GLB) are exact; "wasted" is a static inference:
//  - TEXCOORD_0 is read by three.js only through a texture slot (map/normalMap/aoMap/roughnessMap/...) or by our own shaders (cladding-v10 ?clad=U: skin meshes FACADE_V51_*/ROOF_V51_*/V10_*): material without textures => unused.
//  - TANGENT is read only when the material has a normalMap (three: vertexTangents = attributes.tangent && normalMap); the viewer nulls normalMap on ROOF_V51_panels / ROOF_V10_membrane and deletes 'tangent' on the skin (cladding-v10.js).
//  - COLOR_0: R channel = baked AO (vertex-ao.js) for STRUCTURE/GRANDSTANDS/FOUNDATION; elsewhere THREE multiplies the albedo (vertexColors).  Reported: min/max/stddev per primitive.
import {parseGlb} from './glb-raw.mjs';
import {writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const req = createRequire('/Users/valerio/Desktop/Iacovone/01-Repository/Iacovone-Stadium-V4/outputs/iacovone-viewer/package.json');
const {NodeIO} = req('@gltf-transform/core'), {EXTMeshoptCompression, KHRONOS_EXTENSIONS} = req('@gltf-transform/extensions'), {MeshoptDecoder} = req('meshoptimizer');
await MeshoptDecoder.ready;
const file = process.argv[2], {json} = parseGlb(file);
const io = new NodeIO().registerExtensions([...KHRONOS_EXTENSIONS, EXTMeshoptCompression]).registerDependencies({'meshopt.decoder': MeshoptDecoder});
const doc = await io.read(file), dmeshes = doc.getRoot().listMeshes();
const bvBytes = i => json.bufferViews[i].extensions?.EXT_meshopt_compression?.byteLength ?? json.bufferViews[i].byteLength;
const nodeName = new Map(); json.nodes.forEach(n => { if (n.mesh != null) nodeName.set(n.mesh, n.name); });
const SKIN = /^(FACADE_V51|ROOF_V51|ROOF_V10|FACADE_V10|V10_)/, ROOFNULL = /^(ROOF_V51_panels|ROOF_V10_membrane)$/;
const rows = [], agg = {uv_total: 0, uv_unused: 0, tan_total: 0, tan_unused: 0, tan_roof: 0, col_total: 0, col_flat: 0, col_lowvar: 0};
json.meshes.forEach((mesh, mi) => mesh.primitives.forEach((p, pi) => {
  const mat = json.materials?.[p.material] ?? {}, pbr = mat.pbrMetallicRoughness ?? {};
  const hasTex = !!(pbr.baseColorTexture || pbr.metallicRoughnessTexture || mat.normalTexture || mat.occlusionTexture || mat.emissiveTexture), hasNormal = !!mat.normalTexture;
  const name = nodeName.get(mi) ?? mesh.name, row = {mesh: name, prim: pi, material: mat.name, verts: json.accessors[p.attributes.POSITION].count};
  const uv = p.attributes.TEXCOORD_0, tan = p.attributes.TANGENT, col = p.attributes.COLOR_0;
  if (uv != null) { const b = bvBytes(json.accessors[uv].bufferView); row.uvBytes = b; agg.uv_total += b; if (!hasTex && !SKIN.test(name)) { row.uvUnused = true; agg.uv_unused += b; } }
  if (tan != null) { const b = bvBytes(json.accessors[tan].bufferView); row.tanBytes = b; agg.tan_total += b; if (!hasNormal) { row.tanUnused = 'no-normalmap'; agg.tan_unused += b; } else if (ROOFNULL.test(name) || SKIN.test(name)) { row.tanUnused = 'viewer-overrides'; agg.tan_roof += b; } }
  if (col != null) {
    const b = bvBytes(json.accessors[col].bufferView); row.colBytes = b; agg.col_total += b;
    const a = dmeshes[mi].listPrimitives()[pi].getAttribute('COLOR_0'), arr = a.getArray(), n = a.getCount(), sz = a.getElementSize();
    const st = [0, 1, 2].map(k => { let mn = 255, mx = 0, s = 0, s2 = 0; for (let i = 0; i < n; i++) { const v = arr[i * sz + k]; mn = Math.min(mn, v); mx = Math.max(mx, v); s += v; s2 += v * v; } const m = s / n; return {min: mn, max: mx, mean: +m.toFixed(1), sd: +Math.sqrt(Math.max(0, s2 / n - m * m)).toFixed(2)}; });
    row.color = st; const spread = Math.max(...st.map(x => x.max - x.min)); row.colSpread = spread;
    if (spread === 0) { agg.col_flat += b; row.colorFlat = true; } else if (spread <= 12) { agg.col_lowvar += b; row.colorLowVar = true; }
  }
  rows.push(row);
}));
if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify({agg, rows}, null, 1));
console.log(JSON.stringify(agg));
const top = (k, f) => rows.filter(f).sort((a, b) => b[k] - a[k]).slice(0, 8).map(r => `${r.mesh}[${r.material}] ${r[k]}B`).join('\n  ');
console.log('UV unused top:\n  ' + top('uvBytes', r => r.uvUnused)); console.log('TAN unused top:\n  ' + top('tanBytes', r => r.tanUnused)); console.log('COL by spread:'); console.log('  ' + rows.filter(r => r.colBytes).sort((a, b) => b.colBytes - a.colBytes).slice(0, 10).map(r => `${r.mesh}[${r.material}] ${r.colBytes}B spread=${r.colSpread} sd=${r.color.map(c => c.sd).join('/')}`).join('\n  '));
