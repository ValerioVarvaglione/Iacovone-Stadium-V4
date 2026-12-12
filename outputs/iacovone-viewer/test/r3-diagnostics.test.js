// R3 (REL): ?debug=1 diagnostics — build id, browser/OS without the full user agent, WebGL block, exact 2D reason, bounded error buffer, no personal data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseUA, report, diag, install, probeGL, summaryText } from '../src/diagnostics.js';
import { buildContext } from '../src/release-config.js';

const IPHONE_SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_8 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.1.2 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/123.0.6312.52 Mobile/15E148 Safari/604.1';
const ANDROID_CHROME = 'Mozilla/5.0 (Linux; Android 13; SM-A536B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.6367.82 Mobile Safari/537.36';
const INSTAGRAM = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.0.0';

test('R3 diagnostica: parseUA riconosce browser e OS e non conserva la stringa', () => {
  assert.deepEqual(parseUA(IPHONE_SAFARI), { browser: 'Safari', browserVersion: '14.1.2', os: 'iOS', osVersion: '14.8', mobile: true, inAppBrowser: false });
  assert.equal(parseUA(IPHONE_CHROME).browser, 'Chrome (iOS, motore WebKit)'); assert.equal(parseUA(IPHONE_CHROME).osVersion, '17.4');
  const a = parseUA(ANDROID_CHROME); assert.equal(a.os, 'Android'); assert.equal(a.osVersion, '13'); assert.equal(a.browser, 'Chrome'); assert.equal(a.browserVersion, '124.0.6367.82');
  assert.equal(parseUA(INSTAGRAM).inAppBrowser, true);
  assert.equal(parseUA('', {}).browser, 'unknown');
});

test('R3 diagnostica: il report ha build, configurazione effettiva, WebGL, motivo del 2D, asset falliti, errori; nessun dato personale', () => {
  globalThis.navigator = { userAgent: IPHONE_SAFARI, maxTouchPoints: 5, platform: 'iPhone', deviceMemory: undefined, hardwareConcurrency: 6, language: 'it-IT' };
  diag.clear();
  diag.asset({ url: 'v10/r3-all-web.abc.glb', kind: 'glb', ok: false, ms: 1200, error: new Error('fetch responded with 404') });
  diag.asset({ url: 'environment-v10', kind: 'module', ok: true, ms: 40 });
  diag.fallback({ cause: 'asset-missing', message: 'GLB 404', stage: 'glb', level: 0 });
  diag.shaderError({ program: 'p1', log: 'ERROR: too many varyings' }); diag.contextEvent('lost');
  const ctx = buildContext({ VITE_RELEASE_MODEL_FILE: 'v10/r3-all-web.abc.glb', VITE_RELEASE_MODELS: 'r3-all', VITE_BUILD_ID: 'bbe50f3.abc', VITE_BUILD_COMMIT: 'bbe50f3', VITE_BUILD_DATE: '2026-12-12T09:00:00Z' });
  const rep = report(null, { ctx, search: '?debug=1&glb=exp-all' }), text = JSON.stringify(rep);
  assert.equal(rep.schema, 'iacovone-debug-report/2'); assert.equal(rep.build.id, 'bbe50f3.abc'); assert.equal(rep.build.mode, 'production');
  assert.equal(rep.config.effective.glb, 'r3-all'); assert.deepEqual(rep.config.urlOverridesIgnored, ['glb']);
  assert.equal(rep.device.browser, 'Safari'); assert.equal(rep.device.os, 'iOS'); assert.equal(rep.device.osVersion, '14.8');
  assert.equal(rep.mode3d.fallback2D.cause, 'asset-missing'); assert.equal(rep.assets.failed.length, 1); assert.match(rep.assets.failed[0].error, /404/);
  assert.equal(rep.errors.shader.length, 1); assert.equal(rep.errors.context[0].type, 'lost');
  assert.ok('webgl' in rep && 'timings' in rep && 'scene' in rep);
  assert.doesNotMatch(text, /Mozilla\/5\.0|AppleWebKit|15E148|CPU iPhone OS/, 'niente user agent completo');
  assert.ok(!/\b(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}\b/.test(text.replace(/"(browserVersion|osVersion)":"[\d.]+"/g, '')), 'nessun indirizzo IP');
  assert.match(summaryText(rep), /2D: asset-missing/);
  delete globalThis.navigator;
});

test('R3 diagnostica: buffer di errori limitato a 50 (console.error, window.onerror, unhandledrejection, errori di risorse)', () => {
  diag.clear(); const listeners = {}; const logged = [];
  const win = { addEventListener: (n, f) => { listeners[n] = f; }, console: { error: (...a) => logged.push(a) } };
  const wasInstalled = diag.state.installed; diag.state.installed = false; install(win);
  for (let i = 0; i < 80; i++) win.console.error('boom', i);
  assert.equal(diag.state.errors.length, 50); assert.equal(logged.length, 80, 'console.error continua a funzionare'); assert.match(diag.state.errors.at(-1).message, /boom 79/);
  listeners.error({ message: 'x is not defined', filename: 'https://host/assets/a.js', lineno: 7 }); assert.equal(diag.state.errors.at(-1).kind, 'window.onerror');
  listeners.error({ target: { tagName: 'IMG', src: 'https://host/textures/x.jpg' } }); assert.match(diag.state.errors.at(-1).message, /failed to load img/);
  listeners.unhandledrejection({ reason: new Error('nope') }); assert.equal(diag.state.errors.at(-1).kind, 'unhandledrejection');
  listeners['vite:preloadError']({ payload: new Error('Failed to fetch dynamically imported module') }); assert.equal(diag.state.preloadErrors.length, 1);
  assert.equal(diag.state.errors.length, 50); diag.state.installed = wasInstalled; diag.clear();
});

test('R3 diagnostica: probeGL non lancia mai, rilascia il contesto e dichiara WebGL2 assente', () => {
  const gl = { RENDERER: 1, getParameter: () => 8, getExtension: n => (n === 'WEBGL_lose_context' ? { loseContext() { gl.lost = true; } } : null), getShaderPrecisionFormat: () => ({ precision: 23 }) };
  const doc = { createElement: () => ({ getContext: t => (t === 'webgl2' ? gl : null) }) };
  diag.state.gl = null; const r = probeGL(doc); assert.equal(r.webgl2, true); assert.equal(gl.lost, true, 'il contesto di prova viene rilasciato (iOS ne concede pochi)'); assert.equal(r.maxTextureSize, 8);
  diag.state.gl = null; assert.equal(probeGL({ createElement: () => ({ getContext: () => null }) }).webgl2, false);
  diag.state.gl = null; const bad = probeGL({ createElement() { throw new Error('no dom'); } }); assert.equal(bad.webgl2, false); assert.match(bad.error, /no dom/); diag.state.gl = null;
});
