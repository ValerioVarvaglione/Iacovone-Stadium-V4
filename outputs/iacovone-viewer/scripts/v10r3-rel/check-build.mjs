// R3 build check: every resource the PUBLISHED bundle references must exist, the default configuration must equal what the build ships, and nothing may rewrite the address.
// Usage: node scripts/v10r3-rel/check-build.mjs [distDir=dist-pages] [--remote=http://127.0.0.1:8780/]
//   without --remote it reads the folder; with --remote it ALSO requests every referenced URL over HTTP and fails on any non-200 (404 check against a local server or the live site).
// Exit code 1 + a JSON report on stdout when something fails ("ok": false). Reads only; writes nothing.
import { readdir, readFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, resolve, posix } from 'node:path';
import { config, RELEASE, buildContext } from '../../src/release-config.js';

const root = resolve(new URL('../..', import.meta.url).pathname);
const dist = resolve(root, process.argv.slice(2).find(a => !a.startsWith('--')) ?? 'dist-pages');
const remote = process.argv.find(a => a.startsWith('--remote='))?.slice(9);
const problems = [], notes = [], checks = {};
const fail = (what, detail) => problems.push({ what, detail });
const exists = async rel => { try { return (await stat(join(dist, rel))).isFile(); } catch { return false; } };
const walk = async (dir, base = '') => (await Promise.all((await readdir(join(dist, dir ?? ''), { withFileTypes: true })).map(async e => e.isDirectory() ? walk(join(dir ?? '', e.name)) : [join(dir ?? '', e.name)]))).flat();

const info = JSON.parse(await readFile(join(dist, 'build-info.json'), 'utf8').catch(() => 'null') ?? 'null');
if (!info) fail('build-info.json', 'missing: the folder was not made by scripts/v9/build-pages.mjs');
const html = await readFile(join(dist, 'index.html'), 'utf8').catch(() => ''); if (!html) fail('index.html', 'missing');
const files = await walk('');
const assetFiles = files.filter(f => f.startsWith('assets/') && /\.(js|css)$/.test(f));
const bundle = (await Promise.all(assetFiles.map(async f => [f, await readFile(join(dist, f), 'utf8')])));
const bundleText = bundle.map(([, t]) => t).join('\n');

// 1. nothing rewrites the address
const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
checks.noRedirectScript = !inline.some(s => /replaceState|pushState|location\.(search|href|replace|assign)\s*=/.test(s)) && !/glb=r3-all&clad=P/.test(html + bundleText);
if (!checks.noRedirectScript) fail('address rewrite', 'index.html or the bundle contains a replaceState / redirect to the old experimental query string');
const history = bundle.filter(([, t]) => /history\.(replaceState|pushState)/.test(t)).map(([f]) => f);
checks.bundleHistoryCalls = history; if (history.length) notes.push(`history.replaceState/pushState text found in ${history.join(', ')} (library code? inspect before publishing)`);

// 2. referenced URLs
const refs = new Map();       // url (relative to the document) -> where from
const add = (url, from) => { const clean = url.split('?')[0].replace(/^\.\//, ''); if (!clean || /^(https?:)?\/\//.test(clean) || clean.startsWith('data:')) return; if (!refs.has(clean)) refs.set(clean, from); };
for (const m of html.matchAll(/(?:src|href)="([^"#]+)"/g)) add(m[1], 'index.html');
const ASSET_EXT = '(?:glb|hdr|jpg|jpeg|png|webp|woff2?|json|svg|ico)';
for (const [file, text] of bundle) {
  for (const m of text.matchAll(new RegExp(`["'\`(]((?:\\./)?(?:textures|hdri|v10|crest|assets)/[\\w./%-]+\\.${ASSET_EXT}|(?:\\./)?[\\w-]+-web\\.glb)(?:\\?[^"'\`)]*)?["'\`)]`, 'g'))) add(m[1], file);
  for (const m of text.matchAll(/["']\.\/([\w.-]+-[\w-]{6,12}\.(?:js|css))["']/g)) add(posix.join('assets', m[1]), file);       // import("./chunk-hash.js")
  for (const m of text.matchAll(/["'](assets\/[\w.-]+\.(?:js|css|woff2?))["']/g)) add(m[1], file);                                  // __vite__mapDeps
  for (const m of text.matchAll(/url\(([^)"']*\.(?:woff2?|png|jpg|svg))[^)]*\)/g)) add(posix.join('assets', m[1].replace(/^\.\//, '')), file);   // css url(): relative to the css file in assets/
}
// the baseline (V9) model name is a code path of the baseline mode, which a release build can never enter: proved below instead of shipping 9.4 MB
const BASELINE_ONLY = new Set(['iacovone-v4-professional-web.glb']);
// crest/taranto-crest.png is named by the theme data but only requested when VITE_PUBLISH_CREST=1 (owner-decision build); the neutral public build never reaches it
const crestBuild = files.some(f => f.startsWith('crest/'));
const missing = []; for (const [url, from] of refs) { if (BASELINE_ONLY.has(url) || (!crestBuild && url.startsWith('crest/'))) continue; if (!(await exists(url))) missing.push({ url, from }); }
checks.referencedUrls = refs.size; checks.missingReferences = missing;
if (missing.length) fail('missing resources', missing.slice(0, 20));

// 3. the configuration the bundle uses by default == what build-info says is published
if (info) {
  const ctx = buildContext({ VITE_RELEASE_MODEL_FILE: info.modelFile, VITE_RELEASE_MODELS: info.model, VITE_ASSET_REV: info.assetRev });
  const bare = config('', ctx), old = config('?glb=r3-all&clad=P&env=v10&lp=low&int=v10&cam=fast&sb=v10&sky=B&night=r2', ctx), stale = config('?glb=exp-all&clad=A&sky=A', ctx), exp = config('?debug=1&clad=A', ctx);
  const same = (a, b) => JSON.stringify([...a.params.entries()].sort()) === JSON.stringify([...b.params.entries()].sort());
  checks.defaultsEqualRelease = Object.entries(info.defaults).every(([k, v]) => (k === 'model' ? bare.params.get('glb') : bare.params.get(k)) === String(v));
  checks.oldLinkEqualsBare = same(bare, old); checks.staleLinkFallsBack = same(bare, stale) && stale.ignored.includes('glb');
  checks.debugOverrideWorks = exp.params.get('clad') === 'A';
  checks.modelUrls = [bare, old, stale, exp, config('?release=off', ctx), config('?glb=../../etc', ctx)].map(c => c.modelUrl('./'));
  checks.productionNeverResolvesToBaseline = checks.modelUrls.every(u => u === `./${info.modelFile}`);
  for (const [k, v] of Object.entries({ defaultsEqualRelease: checks.defaultsEqualRelease, oldLinkEqualsBare: checks.oldLinkEqualsBare, staleLinkFallsBack: checks.staleLinkFallsBack, productionNeverResolvesToBaseline: checks.productionNeverResolvesToBaseline })) if (!v) fail(`config: ${k}`, { modelUrls: checks.modelUrls });
  checks.bundleEmbedsModelFile = bundleText.includes(info.modelFile); if (!checks.bundleEmbedsModelFile) fail('bundle', `does not contain the release model file ${info.modelFile}`);
  checks.bundleEmbedsDefaults = ['r3-all', "sky:\"B\"", 'night:"r2"'].map(s => [s, bundleText.includes(s)]);
  checks.modelHashMatchesName = createHash('sha256').update(await readFile(join(dist, info.modelFile))).digest('hex').startsWith(info.modelSha256_10); if (!checks.modelHashMatchesName) fail('model', 'content hash does not match the file name');
  checks.assetRevInBundle = bundleText.includes(info.assetRev); if (!checks.assetRevInBundle) fail('asset version', `${info.assetRev} not embedded: textures/hdri would load without a version`);
}

// 4. no obsolete payload
const v10 = files.filter(f => f.startsWith('v10/')); checks.v10Files = v10;
if (v10.length !== 1) fail('obsolete GLBs', v10);
const glbs = files.filter(f => f.endsWith('.glb')); if (glbs.length !== 1) fail('GLB count', glbs);
const sizes = Object.fromEntries(await Promise.all(files.map(async f => [f, (await stat(join(dist, f))).size])));
const total = Object.values(sizes).reduce((s, v) => s + v, 0);
checks.totalMB = +(total / 1048576).toFixed(2); checks.glbBytes = glbs.map(g => sizes[g]);
const unreferenced = files.filter(f => /^(textures|hdri)\//.test(f) && !bundleText.includes(f)); if (unreferenced.length) fail('unreferenced files', unreferenced);
if (files.some(f => /(^|\/)\.DS_Store$/.test(f))) fail('.DS_Store', 'present in the build');
if (files.some(f => /^(private|crest)\//.test(f)) && !/--with-crest/.test(process.argv.join(' '))) notes.push('crest/ present: owner-decision build (--with-crest)');

// 5. optional: the same URLs over HTTP (local server or live site). 404 / non-200 fails.
if (remote) {
  const base = remote.endsWith('/') ? remote : remote + '/', bad = [];
  for (const url of [ '', ...[...refs.keys()].filter(u => !BASELINE_ONLY.has(u) && (crestBuild || !u.startsWith('crest/'))), info?.modelFile].filter(u => u !== undefined)) {
    try { const r = await fetch(new URL(url, base), { method: 'GET' }); if (r.status !== 200) bad.push({ url, status: r.status }); else await r.arrayBuffer(); } catch (error) { bad.push({ url, error: String(error.message ?? error) }); }
  }
  checks.remote = { base, requested: refs.size + 2, bad }; if (bad.length) fail('HTTP check', bad.slice(0, 20));
}
const result = { ok: problems.length === 0, dist, build: info?.id ?? null, checks, problems, notes };
console.log(JSON.stringify(result, null, 2));
process.exit(result.ok ? 0 : 1);
