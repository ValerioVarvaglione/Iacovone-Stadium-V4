// Audit of the production build (dist-premium): size, duplicates, fonts, private/unauthorised assets, experimental code, GitHub Pages path safety.
// Usage: node scripts/v9/audit-dist.mjs [distDir] [outJson]
import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto'; import { gzipSync } from 'node:zlib';
import { join, relative, extname, resolve } from 'node:path';
const dist = resolve(process.argv[2] ?? 'dist-premium'), outPath = process.argv[3] ? resolve(process.argv[3]) : null;
const walk = dir => readdirSync(dir).flatMap(n => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk(dist).map(p => { const b = readFileSync(p); return { path: relative(dist, p), bytes: b.length, sha: createHash('sha256').update(b).digest('hex'), ext: extname(p), buf: b }; });
const text = files.filter(f => ['.js', '.css', '.html'].includes(f.ext)).map(f => ({ ...f, s: f.buf.toString('utf8') }));
const gz = files.reduce((t, f) => t + (['.glb', '.jpg', '.png', '.woff2', '.hdr'].includes(f.ext) ? f.bytes : gzipSync(f.buf, { level: 9 }).length), 0);
const dup = Object.values(files.reduce((m, f) => ((m[f.sha] ??= []).push(f.path), m), {})).filter(g => g.length > 1);
const js = text.filter(f => f.ext === '.js').map(f => f.s).join('\n'), html = text.find(f => f.path === 'index.html').s;
const glbRefs = [...js.matchAll(/["'`]([^"'`]*\.glb)["'`]/g)].map(m => m[1]), glbFiles = files.filter(f => f.ext === '.glb');
const forbidden = { babylon: /babylon/i, webgpuRenderer: /WebGPURenderer/, ktx2: /basis_transcoder|ktx2-encoder/i, tsl: /three\/tsl/, gltfValidator: /gltf-validator/i, labImport: /\/lab\// };
const hits = Object.fromEntries(Object.entries(forbidden).map(([k, r]) => [k, r.test(js) || r.test(html)]));
const fonts = files.filter(f => /woff2?$/.test(f.path)).map(f => ({ file: f.path, bytes: f.bytes }));
const absolutePaths = [...html.matchAll(/(?:src|href)="(\/[^"]*)"/g)].map(m => m[1]);
const absInJs = [...js.matchAll(/["'`](\/(?:assets|textures|hdri|crest|private)\/[^"'`]*)["'`]/g)].map(m => m[1]);
const report = { dist, files: files.length, totalBytes: files.reduce((t, f) => t + f.bytes, 0), transferEstimateBytes: gz, byType: Object.fromEntries([...new Set(files.map(f => f.ext))].map(e => [e, files.filter(f => f.ext === e).reduce((t, f) => t + f.bytes, 0)])),
  biggest: files.sort((a, b) => b.bytes - a.bytes).slice(0, 6).map(f => ({ path: f.path, bytes: f.bytes })), duplicates: dup, glbFiles: glbFiles.map(f => ({ path: f.path, bytes: f.bytes })), glbReferencedInCode: glbRefs, fonts,
  forbiddenCodeFound: hits, privateOrCrestFiles: files.filter(f => /private|crest/i.test(f.path)).map(f => f.path), absolutePathsInHtml: absolutePaths, absolutePathsInJs: absInJs, noJekyll: files.some(f => f.path === '.nojekyll'), note: 'absolutePathsInJs lists default fallbacks of import.meta.env.BASE_URL (the Pages build sets BASE_URL to ./); GLTFLoader contains the word KTX2Loader but no transcoder is shipped' };
// R3: a RELEASE build (build-info.json from build-pages.mjs) names its GLB literally (versioned file, must be shipped); the template strings `${base}v10/${name}-web.glb` / `${base}iacovone-v4-professional-web.glb` are code paths of dev, LAN and the
// V9 baseline that the release configuration cannot reach: scripts/v10r3-rel/check-build.mjs proves that for every URL variant. Without build-info.json (dist-premium) the V9 rule is unchanged: every referenced GLB must be shipped.
report.releaseBuild = files.some(f => f.path === 'build-info.json');
report.glbReferencedButNotShipped = (report.releaseBuild ? glbRefs.filter(r => !r.includes('${')) : glbRefs).filter(r => !glbFiles.some(f => r.endsWith(f.path)));
report.ok = !dup.length && glbFiles.length === 1 && !report.glbReferencedButNotShipped.length && !Object.values(hits).some(Boolean) && !report.privateOrCrestFiles.length && !absolutePaths.length;
const printable = { ...report }; console.log(JSON.stringify(printable, null, 1)); if (outPath) writeFileSync(outPath, JSON.stringify(printable, null, 2)); process.exitCode = report.ok ? 0 : 1;
