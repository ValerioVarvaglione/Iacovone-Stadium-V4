// R3 (REL): clean production URL. The release configuration is the single source of defaults; the address is never rewritten; old shared links keep working.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { config, RELEASE, buildContext, releaseDefaults, EXPERIMENTAL_KEYS, USER_KEYS, RECOVERY } from '../src/release-config.js';

const PROD = buildContext({ VITE_RELEASE_MODEL_FILE: 'v10/r3-all-web.0123456789.glb', VITE_RELEASE_MODELS: 'r3-all', VITE_ASSET_REV: 'abc' });
const LAN = buildContext({ VITE_PILOT_PREVIEW: '1', VITE_RELEASE_MODEL_FILE: 'v10/r3-all-web.0123456789.glb' });
const DEV = buildContext({ DEV: true });
const entries = c => Object.fromEntries([...c.params.entries()].sort());
const OLD_LINK = '?glb=r3-all&clad=P&env=v10&lp=low&int=v10&cam=fast&sb=v10&sky=B&night=r2';
const src = rel => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const walk = dir => readdirSync(dir).flatMap(f => { const p = join(dir, f); return statSync(p).isDirectory() ? walk(p) : p.endsWith('.js') ? [p] : []; });

test('R3 default: un indirizzo senza parametri = la configurazione di release (tutte le funzioni approvate attive)', () => {
  const c = config('', PROD);
  assert.deepEqual({ glb: c.params.get('glb'), clad: c.params.get('clad'), env: c.params.get('env'), lp: c.params.get('lp'), int: c.params.get('int'), cam: c.params.get('cam'), sb: c.params.get('sb'), sky: c.params.get('sky'), night: c.params.get('night') },
    { glb: 'r3-all', clad: 'P', env: 'v10', lp: 'low', int: 'v10', cam: 'fast', sb: 'v10', sky: 'B', night: 'r2' });
  for (const [k, v] of Object.entries(releaseDefaults())) assert.equal(c.params.get(k), String(v), `default ${k}`);
  assert.equal(c.recoveryLevel, 0); assert.equal(c.hdri, false, 'con il cielo B/C l\'HDRI non serve: non si scarica');
  assert.equal(c.modelUrl('./'), './v10/r3-all-web.0123456789.glb');
});

test('R3 vecchi link: il link condiviso con ?glb=r3-all&clad=P&… dà la stessa pagina dell\'indirizzo pulito (produzione)', () => {
  assert.deepEqual(entries(config(OLD_LINK, PROD)), entries(config('', PROD)));
  assert.equal(config(OLD_LINK, PROD).modelUrl('./'), config('', PROD).modelUrl('./'));
  // anche con parametri in più sconosciuti / ordine diverso / hash
  assert.deepEqual(entries(config('?utm_source=x&night=r2&glb=r3-all&sky=B', PROD)), entries(config('', PROD)));
});

test('R3 vecchi link a modelli che non esistono più (?glb=exp-all) ricadono sul modello di release invece di un 404', () => {
  const c = config('?glb=exp-all&clad=A&sky=A', PROD);
  assert.deepEqual(entries(c), entries(config('', PROD)));
  assert.ok(c.ignored.includes('glb') && c.ignored.includes('clad') && c.ignored.includes('sky'), 'gli override ignorati sono elencati (diagnostica)');
  const forced = config('?debug=1&glb=exp-all', PROD);       // anche con ?debug=1 un modello non spedito non si carica
  assert.equal(forced.params.get('glb'), 'r3-all'); assert.ok(forced.ignored.includes('glb'));
  assert.equal(config('?debug=1&glb=../../etc/passwd', PROD).params.get('glb'), 'r3-all');
});

test('R3 parametri sperimentali: in produzione contano solo con ?debug=1 o ?exp=1; in dev e nella anteprima LAN sempre', () => {
  assert.equal(config('?clad=A', PROD).params.get('clad'), 'P');
  assert.equal(config('?debug=1&clad=A&sky=C&led=event&veg=off', PROD).params.get('clad'), 'A');
  assert.equal(config('?exp=1&sky=C', PROD).params.get('sky'), 'C');
  assert.equal(config('?clad=A', LAN).params.get('clad'), 'A');
  assert.equal(config('?clad=A&sky=C', DEV).params.get('sky'), 'C');
  assert.equal(config('?debug=1&led=event', PROD).params.get('led'), 'event');
  assert.equal(config('', PROD).experimentalAllowed, false); assert.equal(config('?debug=1', PROD).experimentalAllowed, true);
});

test('R3 parametri d\'uso (debug, quality, scene, intro, theme, renderer) valgono sempre, anche in produzione', () => {
  const c = config('?debug=1&quality=LOW&scene=0&intro=0&theme=taranto&renderer=webgl', PROD);
  assert.equal(c.debug, true); assert.equal(c.flat, true);
  for (const [k, v] of Object.entries({ quality: 'LOW', scene: '0', intro: '0', theme: 'taranto', renderer: 'webgl' })) assert.equal(c.params.get(k), v);
  assert.equal(config('', PROD).debug, false);
});

test('R3 release=off (baseline V9) solo in dev/LAN; in produzione è ignorato e mai si chiede il GLB V9', () => {
  const dev = config('?release=off', DEV);
  assert.equal(dev.baseline, true); assert.equal(dev.params.get('env'), 'off'); assert.equal(dev.params.get('clad'), 'off'); assert.equal(dev.modelUrl('/'), '/iacovone-v4-professional-web.glb');
  const prod = config('?release=off&debug=1', PROD);
  assert.equal(prod.baseline, false); assert.equal(prod.params.get('env'), 'v10'); assert.equal(prod.modelUrl('./'), './v10/r3-all-web.0123456789.glb');
  // dev: un indirizzo vuoto è la release (non più la baseline) e carica public/v10/<modello>-web.glb
  assert.equal(config('', DEV).modelUrl('/'), '/v10/r3-all-web.glb'); assert.equal(config('?glb=exp-all', DEV).modelUrl('/'), '/v10/exp-all-web.glb');
});

test('R3 una build di produzione SENZA metadati di release (npm run build → dist-premium) resta la baseline V9: nessun GLB inesistente', () => {
  const plain = config('', buildContext({}));
  assert.equal(plain.baseline, true); assert.equal(plain.modelUrl('./'), './iacovone-v4-professional-web.glb'); assert.equal(plain.params.get('env'), 'off');
});

test('R3 livelli di recupero: 1 = leggero (DPR≤1, niente ombre/ambiente/cladding/HDRI/vegetazione), 2 = minimo (DPR 0.75, niente PMREM)', () => {
  const l0 = config('', PROD), l1 = config('', PROD, { recoveryLevel: 1 }), l2 = config('?recovery=2', PROD);
  assert.equal(l0.recoveryPlan.dprCap, Infinity); assert.equal(l0.recoveryPlan.pmrem, true);
  assert.equal(l1.recoveryLevel, 1); assert.equal(l1.recoveryPlan.dprCap, 1); assert.equal(l1.recoveryPlan.shadows, false); assert.equal(l1.recoveryPlan.pmrem, true); assert.equal(l1.hdri, false);
  for (const k of ['clad', 'env', 'int', 'sb', 'sky', 'night', 'veg', 'led']) assert.equal(l1.params.get(k), 'off', `recovery 1: ${k}`);
  assert.equal(l1.params.get('quality'), 'LOW'); assert.equal(l1.params.get('intro'), '0'); assert.equal(l1.params.get('glb'), 'r3-all', 'lo stadio resta lo stesso GLB tridimensionale');
  assert.equal(l2.recoveryLevel, 2); assert.equal(l2.recoveryPlan.dprCap, 0.75); assert.equal(l2.recoveryPlan.pmrem, false);
  assert.equal(config('?recovery=9', PROD).recoveryLevel, 2, 'massimo 2'); assert.equal(config('?recovery=-3', PROD).recoveryLevel, 0);
  assert.equal(RECOVERY[0].label, 'normale');
});

test('R3 nessun codice riscrive l\'indirizzo: né index.html, né il builder delle pagine, né il bundle sorgente', () => {
  assert.doesNotMatch(src('index.html'), /replaceState|pushState/);
  const build = src('scripts/v9/build-pages.mjs');
  assert.doesNotMatch(build, /history\.replaceState|<script>\(function|VITE_PILOT_PREVIEW = '1'|glb=r3-all&clad=P/);
  const offenders = walk(new URL('../src', import.meta.url).pathname).filter(f => !/\/(main(-v\d[\w-]*)?|next\/(nx-main|scene3d)|nx4\/app)\.js$/.test(f) && /history\.(replaceState|pushState)|location\.(search|hash)\s*=[^=]|location\.(assign|replace)\(/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(offenders, []);
});

test('R3 le letture sparse di location.search sono sostituite dalla configurazione (solo release-config, diagnostics, theme, bench e il boot di main-premium per ?recovery)', () => {
  const allowed = /\/(release-config|diagnostics|bench|main(-premium|-v\d[\w-]*)?|theme\/theme|next\/(nx-main|scene3d)|nx4\/(app|lab\/index)|lab\/lab-config)\.js$/;   // next/nx-main: entry of the separate Next Experience prototype (index-next.html), not part of the production bundle; lab/lab-config: local lab pages, the next assertion keeps them out of every product file
  assert.deepEqual(walk(new URL('../src', import.meta.url).pathname).filter(f => !f.includes('/src/lab/') && !f.includes('/src/nx4/') && /from\s+['"][^'"]*\/lab\/|import\(\s*['"][^'"]*\/lab\//.test(readFileSync(f, 'utf8'))).map(f => f.split('/src/')[1]), []);
  // NX-4 (nx4.html) is a separate page with its own build: it may use the corrected geometry, but no file outside src/nx4 may import it
  assert.deepEqual(walk(new URL('../src', import.meta.url).pathname).filter(f => !f.includes('/src/nx4/') && /(from\s+|import\(\s*)['"][^'"]*\/nx4\//.test(readFileSync(f, 'utf8'))), []);
  const offenders = walk(new URL('../src', import.meta.url).pathname).filter(f => !allowed.test(f) && /new URLSearchParams\(\s*(location\.search|search)/.test(readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')));
  assert.deepEqual(offenders.map(f => f.split('/src/')[1]), []);
  assert.doesNotMatch(src('src/scene-3d.js'), /new URLSearchParams\(location\.search\)/);
  // main-premium reads the raw URL exactly once: ?recovery=N, which must be known BEFORE the configuration is built (manual override for tests)
  assert.equal((src('src/main-premium.js').match(/new URLSearchParams\(location\.search\)/g) ?? []).length, 1);
});

test('R3 chiavi: ogni parametro di release è sperimentale (override solo debug), i parametri d\'uso sono separati', () => {
  for (const k of Object.keys(RELEASE)) if (k !== 'model') assert.ok(EXPERIMENTAL_KEYS.includes(k), k);
  assert.ok(EXPERIMENTAL_KEYS.includes('glb')); assert.deepEqual(EXPERIMENTAL_KEYS.filter(k => USER_KEYS.includes(k)), []);
});

test('R3 chiavi di funzioni ancora sperimentali (es. ?prog=, ?bench=): nessun default imposto; ?motion= solo con ?debug=1; passano solo in dev, LAN o con ?debug=1', () => {
  assert.equal(config('', PROD).params.get('motion'), 'smooth', 'R3: il profilo camera Smooth è il default di release (scelta del Lead, da approvare)');
  assert.equal(config('?motion=cinematic', PROD).params.get('motion'), 'smooth', 'in produzione senza ?debug=1 un override sperimentale viene ignorato');
  assert.equal(config('?debug=1&motion=cinematic', PROD).params.get('motion'), 'cinematic');
  assert.equal(config('?motion=smooth&bench=1', DEV).params.get('bench'), '1');
  assert.equal(config('?utm_source=x', PROD).params.has('utm_source'), false);
});
