// NX payload experiment (measure, don't assume): split r3-all-web.glb into semantic parts and re-encode each with Meshopt; report real byte sizes (raw + gzip).
// Output goes to the scratch dir only; nothing here replaces the production asset. Usage: node scripts/next/glb-split-experiment.mjs <in.glb> <outDir>
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { prune, dedup, meshopt } from '@gltf-transform/functions'; import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { mkdir, stat, readFile } from 'node:fs/promises'; import { gzipSync } from 'node:zlib';
await MeshoptDecoder.ready; await MeshoptEncoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const [src, outDir] = process.argv.slice(2); await mkdir(outDir, { recursive: true });
const classify = n => /^(URB_|V10U_)/i.test(n) ? 'urban' : /^(V10I_truss|TRUSS_V51)/i.test(n) ? 'truss' : 'core';   // core = everything needed for the first useful frame (bowl, roof, facade, pitch, signage, scoreboards, lamps)
const report = {};
for (const part of ['core', 'truss', 'urban']) {
  const doc = await io.read(src); const root = doc.getRoot();
  for (const node of root.listNodes()) { const hasMesh = !!node.getMesh(); if (hasMesh && classify(node.getName()) !== part) node.dispose(); }
  await doc.transform(prune(), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  const file = `${outDir}/nx-${part}.glb`; await io.write(file, doc); const raw = (await stat(file)).size, gz = gzipSync(await readFile(file)).length;
  let tris = 0, nodes = 0; for (const node of doc.getRoot().listNodes()) { const m = node.getMesh(); if (!m) continue; nodes++; for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3; }
  report[part] = { rawBytes: raw, gzipBytes: gz, nodes, tris: Math.round(tris), textures: doc.getRoot().listTextures().length };
}
console.log(JSON.stringify(report, null, 1));
