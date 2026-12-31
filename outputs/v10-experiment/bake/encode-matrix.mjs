// R2 BAKING (5/payload): size and error of every candidate encoding of the baked maps.  node encode-matrix.mjs   (reads work/v10/exp/bake/tex/*.png, writes docs/v10/r2/baking/encode-matrix.json and the encoded files to work/v10/exp/bake/enc/)
// error metrics: colour = PSNR on sRGB 8 bit; normal = angle between the decoded and the lossless unit vector (deg: mean / p99 / max); ORM = mean and max abs error per channel (/255).
import {sharp} from './deps.mjs'; import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
const ROOT = '/Users/valerio/Desktop/Iacovone/01-Repository/Iacovone-Stadium-V4/', TEX = ROOT + 'work/v10/exp/bake/tex/', ENC = ROOT + 'work/v10/exp/bake/enc/'; mkdirSync(ENC, {recursive: true}); mkdirSync(ROOT + 'docs/v10/r2/baking', {recursive: true});
const raw = async buf => { const {data, info} = await sharp(buf).removeAlpha().raw().toBuffer({resolveWithObject: true}); return {data, w: info.width, h: info.height}; };
const psnr = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += d * d; } return 10 * Math.log10(255 * 255 / (s / a.length + 1e-12)); };
const normalErr = (a, b) => { const e = []; for (let i = 0; i < a.length; i += 3) { const v = k => { const x = a[i] / 127.5 - 1, y = a[i + 1] / 127.5 - 1, z = a[i + 2] / 127.5 - 1; return k; }; const n = (d, j) => { let x = d[j] / 127.5 - 1, y = d[j + 1] / 127.5 - 1, z = d[j + 2] / 127.5 - 1; const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
  const p = n(a, i), q = n(b, i); e.push(Math.acos(Math.min(1, Math.max(-1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]))) * 180 / Math.PI); } e.sort((x, y) => x - y); return {mean: e.reduce((s, v) => s + v, 0) / e.length, p99: e[Math.floor(e.length * 0.99)], max: e[e.length - 1]}; };
const chan = (a, b) => [0, 1, 2].map(c => { let s = 0, m = 0, n = 0; for (let i = c; i < a.length; i += 3) { const d = Math.abs(a[i] - b[i]); s += d; if (d > m) m = d; n++; } return {mae: +(s / n / 255).toFixed(5), max: m}; });
const FORMATS = [
  ['png-lossless', s => s.png({compressionLevel: 9, adaptiveFiltering: true})],
  ['png-palette256 (optimize-v4 path)', s => s.png({palette: true, quality: 88, effort: 8, colours: 256})],
  ['jpeg-q78 (optimize-v4 path)', s => s.jpeg({quality: 78, mozjpeg: true})],
  ['jpeg-q85-444', s => s.jpeg({quality: 85, mozjpeg: true, chromaSubsampling: '4:4:4'})],
  ['jpeg-q92-444', s => s.jpeg({quality: 92, mozjpeg: true, chromaSubsampling: '4:4:4'})],
  ['webp-q85', s => s.webp({quality: 85, effort: 6})], ['webp-q92', s => s.webp({quality: 92, effort: 6})], ['webp-lossless', s => s.webp({lossless: true, effort: 6})],
  ['avif-q60', s => s.avif({quality: 60, effort: 4, chromaSubsampling: '4:4:4'})], ['avif-q75', s => s.avif({quality: 75, effort: 4, chromaSubsampling: '4:4:4'})],
];
const MAPS = [['v10bk_color', 'color'], ['v10bk_normal', 'normal'], ['v10bk_orm', 'orm']];
const out = {};
for (const [name, kind] of MAPS) {
  const src = readFileSync(TEX + name + '.png'); const ref = await raw(src); out[name] = {px: [ref.w, ref.h], lossless_png_bytes: src.length, formats: {}};
  for (const [fname, enc] of FORMATS) {
    try {
      const t0 = performance.now(); const buf = await enc(sharp(src).removeAlpha()).toBuffer(); const encMs = performance.now() - t0; const ext = fname.split('-')[0]; writeFileSync(`${ENC}${name}.${fname.split(' ')[0]}.${ext}`, buf);
      const t1 = performance.now(); const dec = await raw(buf); const decMs = performance.now() - t1;     // node/libvips decode: a proxy, the browser decode is measured in-page (measure-gpu.mjs)
      const e = kind === 'color' ? {psnr_db: +psnr(ref.data, dec.data).toFixed(2)} : kind === 'normal' ? normalErr(ref.data, dec.data) : {channels_R_G_B: chan(ref.data, dec.data)};
      out[name].formats[fname] = {bytes: buf.length, ratio_vs_png: +(buf.length / src.length).toFixed(3), node_decode_ms: +decMs.toFixed(1), ...e};
    } catch (err) { out[name].formats[fname] = {error: String(err.message).slice(0, 80)}; }
  }
}
writeFileSync(ROOT + 'docs/v10/r2/baking/encode-matrix.json', JSON.stringify(out, null, 1));
for (const [name] of MAPS) { console.log('\n' + name, out[name].px.join('x'), 'png', out[name].lossless_png_bytes); for (const [f, r] of Object.entries(out[name].formats)) console.log(' ', f.padEnd(36), String(r.bytes ?? r.error).padStart(8), r.psnr_db != null ? 'PSNR ' + r.psnr_db : r.mean != null ? `ang mean ${r.mean.toFixed(2)} p99 ${r.p99.toFixed(2)} max ${r.max.toFixed(1)}` : r.channels_R_G_B ? 'R mae ' + r.channels_R_G_B[0].mae + ' max ' + r.channels_R_G_B[0].max + ' | G ' + r.channels_R_G_B[1].mae + ' | B ' + r.channels_R_G_B[2].mae : ''); }
