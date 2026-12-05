import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
for (const f of process.argv.slice(2)) {
  const d = await io.read(f); const root = d.getRoot();
  const tex = root.listTextures().map(t => [t.getName(), t.getImage().byteLength]).sort((a, b) => b[1] - a[1]);
  const pil = root.listNodes().filter(n => n.getMesh() && /^URB_pilot_/.test(n.getName())).map(n => { const m = n.getMesh(); let tris = 0, bytes = 0; for (const p of m.listPrimitives()) { tris += (p.getIndices()?.getCount() ?? 0) / 3; for (const a of [p.getIndices(), ...p.listAttributes()]) if (a) bytes += a.getArray().byteLength; } return [n.getName(), tris, bytes]; });
  console.log(f.split('/').pop(), 'textures total', tex.reduce((t, x) => t + x[1], 0), 'atlas', tex.filter(t => /pilot/.test(t[0])));
  console.log(' pilots', pil.map(p => `${p[0].replace('URB_pilot_', '')}:${p[1]}t/${(p[2] / 1024).toFixed(0)}KB(raw)`).join('  '));
  console.log(' nodes', root.listNodes().length, 'meshes', root.listMeshes().length);
}
