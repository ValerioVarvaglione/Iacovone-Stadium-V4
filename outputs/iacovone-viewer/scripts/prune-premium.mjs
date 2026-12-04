// Keeps dist-premium minimal: only the V7 web model, the day HDRI and the textures the premium viewer loads.
import { readdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const dist = resolve(new URL('..', import.meta.url).pathname, 'dist-premium');
const keep = new Set(['index.html', 'iacovone-v4-professional-web.glb', 'assets', 'textures', 'hdri']);
for (const name of await readdir(dist)) {
  if (!keep.has(name)) { await rm(join(dist, name), { recursive: true, force: true }); console.log('rimosso', name); }
}
