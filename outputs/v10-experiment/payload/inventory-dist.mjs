// Usage: node inventory-dist.mjs <distDir> [out.json]  -- every file: raw / gzip-9 / brotli-9 bytes, role, referenced-in-code check, load phase.
import {readdirSync, statSync, readFileSync, writeFileSync} from 'node:fs';
import {gzipSync, brotliCompressSync, constants} from 'node:zlib';
import {join, relative, extname, resolve, basename} from 'node:path';
const dist = resolve(process.argv[2]);
const walk = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk(dist).filter(p => basename(p) !== '.DS_Store').map(p => ({p, path: relative(dist, p), buf: readFileSync(p)}));
const code = files.filter(f => /\.(js|css|html)$/.test(f.path)).map(f => f.buf.toString('utf8')).join('\n');
const gz = b => gzipSync(b, {level: 9}).length, br = b => brotliCompressSync(b, {params: {[constants.BROTLI_PARAM_QUALITY]: 9, [constants.BROTLI_PARAM_SIZE_HINT]: b.length}}).length;
const role = f => /\.glb$/.test(f) ? 'glb' : /\.hdr$/.test(f) ? 'hdri' : /^textures\//.test(f) ? 'texture' : /\.woff2?$/.test(f) ? 'font' : /\.css$/.test(f) ? 'css' : /\.html$/.test(f) ? 'html' : /scene-3d/.test(f) ? 'js:scene-3d(three.js+scene)' : /\.js$/.test(f) ? 'js:entry(UI)' : 'other';
// load phase (from the code: index.html -> assets/index-*.js -> dynamic import('./scene-3d.js') -> GLTFLoader(glb) ; hdri async after scene start; textures/grass_* lazily when the pitch material is patched; seat_plastic_normal when seats are built)
const phase = {glb: 'P1 blocca il primo frame del modello (barra di avanzamento)', hdri: 'P2 asincrono, differibile (cielo procedurale già visibile)', texture: 'P2 lazy (grass_detail: solo vicino al campo; seat_plastic: all\'attivazione dei sedili)', font: 'P0 render blocking del testo UI', css: 'P0 blocca il primo paint', html: 'P0', 'js:entry(UI)': 'P0', 'js:scene-3d(three.js+scene)': 'P0b import dinamico dopo l\'entry: precondizione del GLB'};
const rows = files.map(f => {
  const name = basename(f.path), referenced = /\.(js|css|html)$/.test(f.path) || code.includes(name) || (/^textures\//.test(f.path) && code.includes(name.replace(/\.[a-z]+$/, '')));
  const r = role(f.path); const compressible = ['js:scene-3d(three.js+scene)', 'js:entry(UI)', 'css', 'html'].includes(r) || r === 'glb' || r === 'hdri';
  const g = ['font', 'texture'].includes(r) ? f.buf.length : gz(f.buf);
  return {path: f.path, role: r, raw: f.buf.length, gzip: Math.min(g, f.buf.length), brotli: ['font', 'texture'].includes(r) ? f.buf.length : Math.min(br(f.buf), f.buf.length), referencedInCode: referenced, phase: phase[r] ?? '-'};
});
const byRole = {};
for (const r of rows) { const o = byRole[r.role] ??= {files: 0, raw: 0, gzip: 0, brotli: 0}; o.files++; o.raw += r.raw; o.gzip += r.gzip; o.brotli += r.brotli; }
const tot = k => rows.reduce((t, r) => t + r[k], 0), transferred = k => rows.filter(r => r.referencedInCode).reduce((t, r) => t + r[k], 0);
const out = {dist, totals: {raw: tot('raw'), gzip: tot('gzip'), brotli: tot('brotli'), rawReferenced: transferred('raw'), gzipReferenced: transferred('gzip')}, byRole, rows};
if (process.argv[3]) writeFileSync(resolve(process.argv[3]), JSON.stringify(out, null, 1));
for (const r of rows.sort((a, b) => b.raw - a.raw)) console.log(r.path.padEnd(58), String(r.raw).padStart(9), String(r.gzip).padStart(9), String(r.brotli).padStart(9), r.referencedInCode ? '' : ' NON-REFERENCED');
console.log(JSON.stringify({totals: out.totals, byRole}, null, 1));
