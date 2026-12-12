// GitHub Pages build (R3 "clean URL"): relative base, the RELEASE configuration baked in as the default (src/release-config.js), NO redirect script and NO parameters appended to the address.
// Usage: node scripts/v9/build-pages.mjs [outDir=dist-pages] [--with-crest] [--no-check]
// --with-crest: owner-decision build (VITE_PUBLISH_CREST=1 + crest/taranto-crest.png copied from the gitignored private/ folder). Use only on the owner's explicit request; audit-dist.mjs will (correctly) flag it.
// --v10: accepted and ignored (before R3 it switched the experimental build on; the approved V10 features are now the default of every Pages build).
// What ships: index.html, assets/ (hashed by Vite), textures/ + hdri/ (only the files the bundle names, loaded with ?v=<content hash>), v10/<model>-web.<sha256-10>.glb (the ONE release model, versioned by content),
// build-info.json, .nojekyll. Not shipped: any other GLB (V9 included), other public/ files, the private crest.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdir, rm, writeFile, mkdir, copyFile, readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { RELEASE } from '../../src/release-config.js';

const root = resolve(new URL('../..', import.meta.url).pathname), withCrest = process.argv.includes('--with-crest'), noCheck = process.argv.includes('--no-check');
const out = resolve(root, process.argv.slice(2).find(a => !a.startsWith('--')) ?? 'dist-pages');
const sha = async (...files) => { const h = createHash('sha256'); for (const f of files) h.update(await readFile(f)); return h.digest('hex'); };
const filesOf = async dir => { try { return (await readdir(dir)).sort().map(f => join(dir, f)); } catch { return []; } };
const git = (...args) => { try { return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim(); } catch { return ''; } };

// 1. identity of the release: model content hash, texture/HDRI revision, commit (+ "-dirty" when the working tree differs), date
const modelSource = join(root, 'public/v10', `${RELEASE.model}-web.glb`);
const modelHash = (await sha(modelSource)).slice(0, 10), modelFile = `v10/${RELEASE.model}-web.${modelHash}.glb`;
const assetRev = (await sha(...await filesOf(join(root, 'public/textures')), ...await filesOf(join(root, 'public/hdri')))).slice(0, 10);
const dirty = git('status', '--porcelain', '--', 'src', 'index.html', 'public').length > 0;
const commit = (git('rev-parse', '--short', 'HEAD') || 'nogit') + (dirty ? '-dirty' : ''), date = new Date().toISOString();
const buildId = `${commit}.${modelHash}`;

const env = { ...process.env }; delete env.VITE_PUBLISH_CREST; delete env.VITE_PILOT_PREVIEW; if (withCrest) env.VITE_PUBLISH_CREST = '1';
Object.assign(env, { VITE_RELEASE_MODEL_FILE: modelFile, VITE_RELEASE_MODELS: RELEASE.model, VITE_ASSET_REV: assetRev, VITE_BUILD_COMMIT: commit, VITE_BUILD_DATE: date, VITE_BUILD_ID: buildId });
execFileSync('npx', ['vite', 'build', '--base', './', '--outDir', out, '--emptyOutDir'], { cwd: root, env, stdio: 'inherit' });

// 2. keep only what the release loads
const keep = new Set(['index.html', 'assets', 'textures', 'hdri', 'v10', ...(withCrest ? ['crest'] : [])]);
for (const name of await readdir(out)) if (!keep.has(name)) { await rm(join(out, name), { recursive: true, force: true }); console.log('removed', name); }
await rm(join(out, 'v10'), { recursive: true, force: true }); await mkdir(join(out, 'v10'), { recursive: true });
await copyFile(modelSource, join(out, modelFile));                       // the V9 GLB and every experimental model stay out: nothing in the release resolves to them (check-build.mjs proves it)
const bundleText = (await Promise.all((await readdir(join(out, 'assets'))).filter(f => /\.(js|css)$/.test(f)).map(f => readFile(join(out, 'assets', f), 'utf8')))).join('\n');
for (const dir of ['textures', 'hdri']) for (const f of await readdir(join(out, dir))) if (!bundleText.includes(`${dir}/${f}`)) { await rm(join(out, dir, f)); console.log('removed unreferenced', `${dir}/${f}`); }
if (withCrest) { await mkdir(join(out, 'crest'), { recursive: true }); await copyFile(join(root, 'private/taranto-crest.png'), join(out, 'crest/taranto-crest.png')); }
await writeFile(join(out, '.nojekyll'), '');

// 3. build-info.json: what this folder is (read by scripts/v10r3-rel/check-build.mjs; public, no private data)
const size = async rel => (await stat(join(out, rel))).size;
await writeFile(join(out, 'build-info.json'), JSON.stringify({ id: buildId, commit, date, model: RELEASE.model, modelFile, modelSha256_10: modelHash, modelBytes: await size(modelFile), assetRev, defaults: Object.fromEntries(Object.entries(RELEASE)), note: 'The address is never rewritten: these are the DEFAULTS of this build (src/release-config.js).' }, null, 2));
console.log('pages build ready:', out, '·', buildId, '·', modelFile);
if (!noCheck) execFileSync('node', [join(root, 'scripts/v10r3-rel/check-build.mjs'), out], { cwd: root, stdio: 'inherit' });
