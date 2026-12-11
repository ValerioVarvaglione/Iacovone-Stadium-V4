// Usage: node glb-transfer.mjs <file.glb>...  -- estimated transfer by component: each role's bytes compressed as an independent stream (gzip-9 / brotli-9; real servers: GitHub Pages = gzip).
import {parseGlb} from './glb-raw.mjs';
import {gzipSync, brotliCompressSync, constants} from 'node:zlib';
import {readFileSync} from 'node:fs';
const gz = b => gzipSync(b, {level: 9}).length, br = b => brotliCompressSync(b, {params: {[constants.BROTLI_PARAM_QUALITY]: 9, [constants.BROTLI_PARAM_LGWIN]: 24}}).length;
for (const f of process.argv.slice(2)) {
  const {json, bin, jsonBytes} = parseGlb(f), bv = json.bufferViews, roles = {};
  const ext = i => bv[i].extensions?.EXT_meshopt_compression, off = i => ext(i) ? ext(i).byteOffset ?? 0 : bv[i].byteOffset ?? 0, len = i => ext(i) ? ext(i).byteLength : bv[i].byteLength;
  const add = (r, i) => (roles[r] ??= []).push(bin.subarray(off(i), off(i) + len(i)));
  (json.images ?? []).forEach(im => add('images', im.bufferView));
  const seen = new Set();
  for (const m of json.meshes) for (const p of m.primitives) {
    for (const [s, a] of Object.entries(p.attributes)) { const v = json.accessors[a].bufferView; if (!seen.has(v)) { seen.add(v); add('attr_' + s.replace(/_\d+$/, ''), v); } }
    if (p.indices != null) { const v = json.accessors[p.indices].bufferView; if (!seen.has(v)) { seen.add(v); add('indices', v); } }
  }
  const rows = Object.entries(roles).map(([r, parts]) => { const b = Buffer.concat(parts); return {part: r, raw: b.length, gzip: gz(b), brotli: br(b)}; });
  const j = Buffer.from(JSON.stringify(json)); rows.push({part: 'json_chunk', raw: jsonBytes, gzip: gz(Buffer.from(readFileSync(f).subarray(20, 20 + jsonBytes))), brotli: br(Buffer.from(readFileSync(f).subarray(20, 20 + jsonBytes)))});
  const t = rows.reduce((a, r) => ({raw: a.raw + r.raw, gzip: a.gzip + r.gzip, brotli: a.brotli + r.brotli}), {raw: 0, gzip: 0, brotli: 0});
  console.log(f.split('/').pop()); for (const r of rows) console.log('  ' + r.part.padEnd(16) + String(r.raw).padStart(10) + String(r.gzip).padStart(10) + String(r.brotli).padStart(10)); console.log('  ' + 'SUM'.padEnd(16) + String(t.raw).padStart(10) + String(t.gzip).padStart(10) + String(t.brotli).padStart(10));
}
