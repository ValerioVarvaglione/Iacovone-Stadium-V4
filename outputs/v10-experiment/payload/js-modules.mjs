// Usage: node js-modules.mjs <dir with built assets/*.js + .map>  -- attributes the MINIFIED output bytes of each chunk to source modules, using the source-map mappings (VLQ).
import {readdirSync, readFileSync} from 'node:fs';
const dir = process.argv[2] + '/assets', B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const vlq = s => { const out = []; let shift = 0, v = 0; for (const ch of s) { const d = B64.indexOf(ch); v += (d & 31) << shift; if (d & 32) shift += 5; else { out.push(v & 1 ? -(v >> 1) : v >> 1); v = 0; shift = 0; } } return out; };
for (const f of readdirSync(dir).filter(f => f.endsWith('.js'))) {
  const code = readFileSync(`${dir}/${f}`, 'utf8'), map = JSON.parse(readFileSync(`${dir}/${f}.map`, 'utf8')), lines = code.split('\n'), per = {};
  let src = 0; map.mappings.split(';').forEach((line, li) => { let col = 0; const segs = line.split(',').filter(Boolean).map(s => { const d = vlq(s); col += d[0]; if (d.length > 1) src += d[1]; return {col, src: d.length > 1 ? src : -1}; });
    segs.forEach((s, i) => { const end = i + 1 < segs.length ? segs[i + 1].col : (lines[li] ?? '').length; const name = s.src < 0 ? '(unmapped)' : map.sources[s.src].replace(/^(\.\.\/)+/, ''); per[name] = (per[name] ?? 0) + Math.max(0, end - s.col); }); });
  const groups = {}; for (const [n, b] of Object.entries(per)) { const g = /node_modules\/three\/src\/renderers\/webgl\/|node_modules\/three\/src\/renderers\/shaders/.test(n) ? 'three: WebGLRenderer+shaders' : /node_modules\/three\/examples/.test(n) ? 'three/examples (loaders, libs)' : /node_modules\/three\//.test(n) ? 'three: core/math/objects/geometries' : /node_modules/.test(n) ? 'other node_modules' : n.startsWith('src/') ? 'app: ' + n : n; groups[g] = (groups[g] ?? 0) + b; }
  console.log(f, code.length); for (const [g, b] of Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 14)) console.log('  ', String(b).padStart(8), g);
  const mods = Object.entries(per).sort((a, b) => b[1] - a[1]).slice(0, 12); console.log('  top modules:'); for (const [n, b] of mods) console.log('  ', String(b).padStart(8), n.slice(-80));
}
