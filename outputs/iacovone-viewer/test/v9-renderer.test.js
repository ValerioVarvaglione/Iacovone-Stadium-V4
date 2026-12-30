import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { resolveRenderer, watchContext, RENDERER_MODES } from '../src/renderer-adapter.js';

test('V9 renderer: auto e webgl scelgono WebGL2; il report non dichiara mai WebGPU', () => {
  for (const requested of ['auto', 'webgl', undefined, 'garbage']) {
    const r = resolveRenderer({ requested, hasWebGL2: true, hasWebGPU: true });
    assert.equal(r.active, 'webgl'); assert.equal(r.backend, 'WebGL2');
  }
});

test('V9 renderer: webgpu richiesto resta WebGL finché i materiali di produzione non sono portati, e lo dice', () => {
  const withGpu = resolveRenderer({ requested: 'webgpu', hasWebGL2: true, hasWebGPU: true });
  assert.equal(withGpu.requested, 'webgpu'); assert.equal(withGpu.active, 'webgl'); assert.match(withGpu.reason, /lab prototype|not ported/);
  const noGpu = resolveRenderer({ requested: 'webgpu', hasWebGL2: true, hasWebGPU: false });
  assert.equal(noGpu.active, 'webgl'); assert.match(noGpu.reason, /unavailable/);
});

test('V9 renderer: senza WebGL2 il report è "none" (modalità piatta), non un backend inventato', () => {
  const r = resolveRenderer({ requested: 'auto', hasWebGL2: false, hasWebGPU: true });
  assert.equal(r.active, 'none'); assert.equal(r.backend, null);
  assert.deepEqual(RENDERER_MODES, ['auto', 'webgl', 'webgpu']);
});

test('V9 renderer: perdita del contesto -> attesa, ripristino -> ridisegno, mancato ripristino -> fallback', async () => {
  const listeners = {}; const canvas = { addEventListener: (n, f) => { listeners[n] = f; }, removeEventListener: n => { delete listeners[n]; } };
  const report = { contextLosses: 0, contextRestored: 0 }; const calls = [];
  const stop = watchContext(canvas, report, { graceMs: 30, onLost: () => calls.push('lost'), onRestored: () => calls.push('restored'), onFailed: () => calls.push('failed') });
  let prevented = false; listeners.webglcontextlost({ preventDefault: () => { prevented = true; } });
  assert.ok(prevented, 'preventDefault: altrimenti il browser non ripristina il contesto'); assert.equal(report.lost, true);
  listeners.webglcontextrestored(); await new Promise(r => setTimeout(r, 60));
  assert.deepEqual(calls, ['lost', 'restored']); assert.equal(report.contextRestored, 1);
  listeners.webglcontextlost({ preventDefault() {} }); await new Promise(r => setTimeout(r, 60));
  assert.deepEqual(calls, ['lost', 'restored', 'lost', 'failed']);
  stop(); assert.equal(Object.keys(listeners).length, 0);
});

test('V9 isolamento: il bundle di produzione non importa WebGPU, Babylon, KTX2 encoder né il laboratorio', () => {
  const walk = dir => readdirSync(dir).flatMap(f => { const p = join(dir, f); return statSync(p).isDirectory() ? walk(p) : p.endsWith('.js') ? [p] : []; });
  const offenders = [];
  const files = walk(new URL('../src', import.meta.url).pathname);
  // src/bench.js is the dev-only V2 benchmark entry (bench.html): it may import three/webgpu, but nothing in the production graph may import it
  for (const file of files.filter(f => !f.endsWith('/bench.js') && !f.includes('/src/nx4/'))) {   // src/nx4 is a separate page: r3-release.test.js checks that nothing else imports it
    const text = readFileSync(file, 'utf8');
    if (/from\s+['"](three\/webgpu|three\/tsl|@babylonjs\/|ktx2-encoder|gltf-validator)|from\s+['"][./]*lab\//.test(text) || /import\(\s*['"](three\/webgpu|@babylonjs)/.test(text)) offenders.push(file);
  }
  assert.deepEqual(offenders, []);
  assert.deepEqual(files.filter(f => /from\s+['"][./]*bench\.js['"]|import\(['"][./]*bench\.js/.test(readFileSync(f, 'utf8'))), [], 'nessuno importa bench.js');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'); assert.doesNotMatch(html, /lab\//);
});
