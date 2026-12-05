// glTF-Validator (Khronos) over a GLB. The validator does not know EXT_meshopt_compression, so a meshopt GLB is first decoded to a plain GLB in memory
// (same data the browser decoder produces) and THAT is validated. KTX2 textures (KHR_texture_basisu) are validated as the extension it supports.
// Usage: node validate-glb.mjs <file.glb> [out.json]
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import validator from 'gltf-validator';
const require = createRequire(import.meta.url);
const { NodeIO } = require('../node_modules/@gltf-transform/core');
const { ALL_EXTENSIONS, EXTMeshoptCompression } = require('../node_modules/@gltf-transform/extensions');
const { MeshoptDecoder } = require('../node_modules/meshoptimizer');
const [file, out] = process.argv.slice(2);
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(file); const hadMeshopt = doc.getRoot().listExtensionsUsed().some(e => e.extensionName === 'EXT_meshopt_compression');
for (const ext of doc.getRoot().listExtensionsUsed()) if (ext.extensionName === 'EXT_meshopt_compression') ext.dispose();
const bytes = await io.writeBinary(doc);
const report = await validator.validateBytes(bytes, { uri: file.split('/').pop(), maxIssues: 400 });
const sev = ['error', 'warning', 'info', 'hint'], codes = {};
for (const m of report.issues.messages) { const k = `${sev[m.severity]}:${m.code}`; codes[k] = (codes[k] ?? 0) + 1; }
const summary = { file: file.split('/').slice(-3).join('/'), validatorVersion: report.validatorVersion, decodedFromMeshopt: hadMeshopt, fileBytes: (await readFile(file)).length, decodedBytes: bytes.length,
  errors: report.issues.numErrors, warnings: report.issues.numWarnings, infos: report.issues.numInfos, hints: report.issues.numHints,
  generator: report.info?.generator, extensionsUsed: report.info?.extensionsUsed, drawCallCount: report.info?.drawCallCount, totalVertexCount: report.info?.totalVertexCount, totalTriangleCount: report.info?.totalTriangleCount, issueCodes: codes };
console.log(JSON.stringify(summary, null, 2));
if (out) await writeFile(out, JSON.stringify({ summary, firstMessages: report.issues.messages.slice(0, 40) }, null, 2));
process.exitCode = report.issues.numErrors ? 1 : 0;
