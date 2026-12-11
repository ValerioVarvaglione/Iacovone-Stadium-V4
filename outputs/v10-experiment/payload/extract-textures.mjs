// Usage: node extract-textures.mjs <file.glb> <outDir>  -- writes every embedded image (COPY, read-only on the GLB) for the recompression experiments.
import {parseGlb} from './glb-raw.mjs';
import {mkdirSync, writeFileSync} from 'node:fs';
const [f, out] = process.argv.slice(2); mkdirSync(out, {recursive: true});
const {json, bin} = parseGlb(f);
json.images.forEach((im, i) => { const v = json.bufferViews[im.bufferView], name = (json.textures.find(t => t.source === i) && json.images[i].name) || im.name || 'img' + i; writeFileSync(`${out}/${name}.${im.mimeType === 'image/png' ? 'png' : 'jpg'}`, bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)); });
console.log(json.images.length, 'images ->', out);
