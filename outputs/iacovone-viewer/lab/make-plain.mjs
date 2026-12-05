// Decode the meshopt web GLB into a plain GLB (same geometry/textures) so that every library in the lab reads the same input without a meshopt decoder.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { mkdir } from 'node:fs/promises';
await MeshoptDecoder.ready; await mkdir(new URL('./out/', import.meta.url).pathname, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(new URL('../public/iacovone-v4-professional-web.glb', import.meta.url).pathname);
for (const ext of doc.getRoot().listExtensionsUsed()) if (ext.extensionName === 'EXT_meshopt_compression') ext.dispose();
await io.write(new URL('./out/plain.glb', import.meta.url).pathname, doc); console.log('lab/out/plain.glb');
