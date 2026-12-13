// Lists nodes/materials of a GLB (meshopt-compressed ok): name prefixes, triangle counts, material table. Usage: node scripts/next/glb-inventory.mjs <file.glb>
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(process.argv[2]), root = doc.getRoot(); const groups = {}; let total = 0;
for (const node of root.listNodes()) { const mesh = node.getMesh(); if (!mesh) continue; let t = 0; for (const p of mesh.listPrimitives()) t += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3; total += t;
  const key = node.getName().replace(/[_\-.]?\d+$/g, '').split(/[_]/).slice(0, 2).join('_'); const g = groups[key] ??= { nodes: 0, tris: 0 }; g.nodes++; g.tris += t; }
console.log('nodes with mesh', root.listNodes().filter(n => n.getMesh()).length, 'tris', Math.round(total), 'materials', root.listMaterials().length, 'textures', root.listTextures().length);
console.log(Object.entries(groups).sort((a, b) => b[1].tris - a[1].tris).slice(0, 40).map(([k, v]) => `${k.padEnd(34)} ${String(v.nodes).padStart(4)} nodes ${String(Math.round(v.tris)).padStart(8)} tris`).join('\n'));
console.log('--- materials'); console.log(root.listMaterials().map(m => `${m.getName()} rough=${m.getRoughnessFactor().toFixed(2)} metal=${m.getMetallicFactor().toFixed(2)} emis=${m.getEmissiveFactor().map(v => v.toFixed(2)).join(',')} tex=${[m.getBaseColorTexture(), m.getNormalTexture(), m.getEmissiveTexture(), m.getOcclusionTexture()].filter(Boolean).length}`).join('\n'));
