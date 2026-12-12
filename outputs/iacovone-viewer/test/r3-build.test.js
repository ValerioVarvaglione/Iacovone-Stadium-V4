// R3 (REL): the published build. Builds into a temp folder (vite, ~3 s), then runs scripts/v10r3-rel/check-build.mjs: every referenced URL exists, defaults == published configuration,
// no address rewriting, one versioned GLB, no obsolete payload. Negative cases prove the check can fail.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const hasModel = existsSync(join(root, 'public/v10/r3-all-web.glb'));
const dist = mkdtempSync(join(tmpdir(), 'iacovone-r3-build-'));
const check = (dir = dist) => { const r = spawnSync('node', [join(root, 'scripts/v10r3-rel/check-build.mjs'), dir], { cwd: root, encoding: 'utf8' }); let json = null; try { json = JSON.parse(r.stdout); } catch { /* not json */ } return { code: r.status, json, raw: r.stdout + r.stderr }; };
test.after(() => rmSync(dist, { recursive: true, force: true }));

test('R3 build pubblicata: nessuno script di redirect, un solo GLB versionato per contenuto, nessuna risorsa obsoleta, ogni riferimento esiste', { skip: !hasModel && 'public/v10/r3-all-web.glb assente' }, () => {
  execFileSync('node', [join(root, 'scripts/v9/build-pages.mjs'), dist, '--no-check'], { cwd: root, stdio: 'ignore' });
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /replaceState|history\.|glb=r3-all/);
  const info = JSON.parse(readFileSync(join(dist, 'build-info.json'), 'utf8'));
  assert.match(info.modelFile, /^v10\/r3-all-web\.[0-9a-f]{10}\.glb$/);
  assert.deepEqual(readdirSync(join(dist, 'v10')), [info.modelFile.split('/')[1]]);
  const r = check(); assert.equal(r.code, 0, r.raw.slice(0, 800)); assert.equal(r.json.ok, true);
  assert.equal(r.json.checks.defaultsEqualRelease, true); assert.equal(r.json.checks.oldLinkEqualsBare, true); assert.equal(r.json.checks.staleLinkFallsBack, true); assert.equal(r.json.checks.productionNeverResolvesToBaseline, true);
  assert.deepEqual(r.json.checks.missingReferences, []);
  assert.ok(!existsSync(join(dist, 'iacovone-v4-professional-web.glb')), 'il GLB V9 non è nella build pubblicata');
  assert.ok(r.json.checks.totalMB < 15.35, `peso ${r.json.checks.totalMB} MB (baseline V9: 15,35 MB)`);
});

test('R3 check-build: fallisce se manca una risorsa referenziata, se compare un redirect o un GLB in più', { skip: !hasModel && 'public/v10/r3-all-web.glb assente' }, () => {
  rmSync(join(dist, 'textures/seat_plastic_normal.jpg'));
  let r = check(); assert.equal(r.code, 1); assert.ok(r.json.problems.some(p => p.what === 'missing resources'));
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  writeFileSync(join(dist, 'index.html'), html.replace('<head>', "<head><script>history.replaceState(null,'',location.pathname+'?glb=r3-all&clad=P')</script>"));
  r = check(); assert.ok(r.json.problems.some(p => p.what === 'address rewrite'));
  writeFileSync(join(dist, 'v10/extra-web.glb'), 'x'); r = check(); assert.ok(r.json.problems.some(p => /obsolete GLBs|GLB count/.test(p.what)));
});
