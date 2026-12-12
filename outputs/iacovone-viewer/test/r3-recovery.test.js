// R3 (REL): recovery sequence — at most two simplified attempts, selection kept, no endless loop, WebGL2 absence goes straight to 2D.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as rec from '../src/recovery.js';

const fakeStorage = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: k => { m.delete(k); }, m }; };
const brokenStorage = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
const SEATS = ['W-L-01-02', 'W-L-01-03'];

/** one page life: boot from storage, then fail with `cause`; returns what the page would do */
function life(storage, cause, { selection = SEATS, sector = 'west' } = {}) {
  const plan = rec.bootPlan(rec.read(storage)); let record = plan.record;
  const decision = rec.decide({ cause, record });
  if (decision.action === 'reload') { record = rec.beforeReload(record, decision, { cause, selection, sector }); assert.equal(rec.write(storage, record), true); }
  return { plan, decision, record };
}

test('R3 recupero: tentativo normale → livello 1 → livello 2 → 2D (al massimo 2 tentativi, poi basta)', () => {
  const st = fakeStorage();
  const a = life(st, 'onModel'); assert.equal(a.plan.level, 0); assert.equal(a.decision.action, 'reload'); assert.equal(a.decision.level, 1);
  const b = life(st, 'onModel'); assert.equal(b.plan.level, 1); assert.equal(b.decision.action, 'reload'); assert.equal(b.decision.level, 2);
  const c = life(st, 'onModel'); assert.equal(c.plan.level, 2); assert.equal(c.decision.action, 'flat', 'dopo il livello 2 resta il 2D'); assert.match(c.decision.why, /exhausted/);
  assert.equal(c.record.attempts, 2);
});

test('R3 recupero: la selezione dei posti e il settore sopravvivono al ricaricamento (anche due volte)', () => {
  const st = fakeStorage();
  life(st, 'context-lost', { selection: SEATS, sector: 'east' });
  const p1 = rec.bootPlan(rec.read(st)); assert.equal(p1.restore, true); assert.deepEqual(p1.record.selection, SEATS); assert.equal(p1.record.sector, 'east');
  life(st, 'onModel', { selection: [...SEATS, 'E-U-02-05'], sector: 'east' });
  const p2 = rec.bootPlan(rec.read(st)); assert.deepEqual(p2.record.selection, [...SEATS, 'E-U-02-05']); assert.equal(p2.level, 2);
});

test('R3 recupero: senza WebGL2 niente tentativi (non c\'è nulla da semplificare): 2D subito', () => {
  const r = life(fakeStorage(), 'no-webgl2'); assert.equal(r.decision.action, 'flat');
});

test('R3 recupero: file mancante/in cache obsoleta (chunk o GLB 404) = UN solo ricaricamento semplice, poi 2D; i livelli non servono', () => {
  const st = fakeStorage();
  const a = life(st, 'import'); assert.equal(a.decision.action, 'reload'); assert.equal(a.decision.plain, true); assert.equal(a.decision.level, 0);
  assert.equal(a.record.attempts, 0, 'il ricaricamento semplice non consuma un tentativo di recupero'); assert.equal(a.record.staleReloaded, true);
  const b = life(st, 'import'); assert.equal(b.decision.action, 'flat');
  const st2 = fakeStorage(); life(st2, 'asset-missing'); assert.equal(life(st2, 'asset-missing').decision.action, 'flat');
});

test('R3 recupero: nessun ciclo infinito se sessionStorage non funziona (il ricaricamento non saprebbe ricordare il livello)', () => {
  assert.equal(rec.write(brokenStorage, { level: 1 }), false);
  assert.deepEqual(rec.read(brokenStorage).selection, []); assert.equal(rec.read(null).level, 0);
  const full = { getItem: () => null, setItem() { /* silently drops */ } }; assert.equal(rec.write(full, { level: 1 }), false, 'una scrittura non rileggibile non vale');
});

test('R3 recupero: una scheda uccisa durante il caricamento (nessun errore, record ancora «loading») passa al livello successivo con la selezione', () => {
  const st = fakeStorage(); rec.write(st, { ...rec.read(st), status: 'loading', level: 0, selection: SEATS, sector: 'north' });
  const plan = rec.bootPlan(rec.read(st));
  assert.equal(plan.crashSuspected, true); assert.equal(plan.level, 1); assert.deepEqual(plan.record.selection, SEATS); assert.ok(plan.record.causes.includes('tab-crash'));
  // chi lascia la pagina (pagehide → «left») non è un crash
  const st2 = fakeStorage(); rec.write(st2, { ...rec.read(st2), status: 'left', level: 0 }); assert.equal(rec.bootPlan(rec.read(st2)).crashSuspected, false);
  // dopo 2 crash di fila si arriva al 2 e non oltre
  const st3 = fakeStorage(); rec.write(st3, { ...rec.read(st3), status: 'loading', level: 2, attempts: 2 }); assert.equal(rec.bootPlan(rec.read(st3)).level, 2);
});

test('R3 «Riprova 3D»: un nuovo ciclo (non automatico, non infinito) con la selezione; dopo una scelta volontaria riparte dal livello 0', () => {
  const failed = { ...rec.read(fakeStorage()), level: 2, attempts: 2, status: 'failed' };
  const retry = rec.manualRetry(failed, { selection: SEATS, sector: 'west' });
  assert.equal(retry.attempts, 0); assert.equal(retry.level, 1, 'si sa che il livello 0 non funziona qui'); assert.deepEqual(retry.selection, SEATS); assert.equal(retry.status, 'reloading');
  assert.equal(rec.manualRetry({ ...failed, level: 0 }, { voluntary: true }).level, 0);
  // dopo il retry il ciclo ha di nuovo al massimo 2 tentativi
  const st = fakeStorage(); rec.write(st, retry);
  const l1 = life(st, 'onModel'); assert.equal(l1.plan.level, 1); assert.equal(l1.decision.level, 2); assert.equal(life(st, 'onModel').decision.action, 'flat');
});

test('R3 una nuova visita nella stessa sessione dopo successo riparte dall\'ultimo livello che ha funzionato; dopo un 2D definitivo riparte da 0 con tentativi nuovi', () => {
  const st = fakeStorage(); rec.write(st, { ...rec.read(st), status: 'ok', level: 1, lastGood: 1, attempts: 1 });
  const p = rec.bootPlan(rec.read(st)); assert.equal(p.level, 1); assert.equal(p.record.attempts, 0);
  const st2 = fakeStorage(); rec.write(st2, { ...rec.read(st2), status: 'failed', level: 2, attempts: 2 });
  const q = rec.bootPlan(rec.read(st2)); assert.equal(q.level, 0); assert.equal(q.record.attempts, 0);
});

test('R3 main-premium: ogni ingresso nel 2D dichiara la causa; onError passa dal recupero; niente WebGL1 come «3D disponibile»', () => {
  const main = readFileSync(new URL('../src/main-premium.js', import.meta.url), 'utf8');
  const calls = [...main.matchAll(/\benterFlat\(([^\n]*)\)/g)].map(m => m[1]).filter(a => !a.startsWith('message'));
  assert.ok(calls.length >= 4);
  for (const a of calls) assert.match(a, /cause/, `enterFlat senza causa: ${a}`);
  assert.match(main, /onError\(error, stage = 'glb'\) \{[^\n]*sceneFailed\(recovery\.classify\(error, stage\), error, stage\)/);
  assert.doesNotMatch(main, /c\.getContext\('webgl2'\) \|\| c\.getContext\('webgl'\)/, 'WebGL1 non basta a three.js r181');
  assert.match(main, /id = 'retry3d-btn'/); assert.match(main, /manualRetry/);
  assert.match(main, /recovery\.write\(storage, next\)\) \{[^]*location\.reload\(\)/, 'si ricarica solo se il record è stato scritto davvero');
});

test('R3 contesto WebGL perso mentre la pagina è in background: il tempo di grazia conta solo a pagina visibile (prima scadeva in background e portava al 2D)', async () => {
  const { watchContext } = await import('../src/renderer-adapter.js');
  const listeners = {}, docListeners = {};
  const canvas = { addEventListener: (n, f) => { listeners[n] = f; }, removeEventListener: n => { delete listeners[n]; } };
  globalThis.document = { hidden: true, addEventListener: (n, f) => { docListeners[n] = f; }, removeEventListener: n => { delete docListeners[n]; } };
  try {
    const report = { contextLosses: 0, contextRestored: 0 }, calls = [];
    const stop = watchContext(canvas, report, { graceMs: 40, onLost: () => calls.push('lost'), onRestored: () => calls.push('restored'), onFailed: () => calls.push('failed') });
    listeners.webglcontextlost({ preventDefault() {} });
    await new Promise(r => setTimeout(r, 120));
    assert.deepEqual(calls, ['lost'], 'in background nessun fallimento anche dopo 3× il tempo di grazia');
    document.hidden = false; docListeners.visibilitychange();                      // l'utente torna sulla scheda: ora il conto parte
    listeners.webglcontextrestored(); await new Promise(r => setTimeout(r, 120));
    assert.deepEqual(calls, ['lost', 'restored'], 'il browser ripristina il contesto al ritorno: nessun 2D');
    document.hidden = true; listeners.webglcontextlost({ preventDefault() {} }); document.hidden = false; docListeners.visibilitychange(); await new Promise(r => setTimeout(r, 120));
    assert.deepEqual(calls, ['lost', 'restored', 'lost', 'failed'], 'a pagina visibile senza ripristino scatta il recupero');
    stop(); assert.equal(Object.keys(docListeners).length, 0);
  } finally { delete globalThis.document; }
});

test('R3 createRenderer: senza WebGL2 lancia un errore tipizzato (causa «no-webgl2»); in recupero niente MSAA né high-performance', async () => {
  const { createRenderer, RendererUnavailableError } = await import('../src/renderer-adapter.js');
  assert.throws(() => createRenderer({}, {}), e => e instanceof RendererUnavailableError && e.code === 'no-webgl2');
  globalThis.WebGL2RenderingContext = class {};
  try {
    const seen = []; const THREE = { WebGLRenderer: class { constructor(o) { seen.push(o); this.capabilities = { isWebGL2: true }; } getContext() { return { getExtension: () => null }; } } };
    createRenderer(THREE, { recovery: 0 }); createRenderer(THREE, { recovery: 1 });
    assert.deepEqual([seen[0].antialias, seen[0].powerPreference], [true, 'high-performance']); assert.deepEqual([seen[1].antialias, seen[1].powerPreference], [false, 'default']);
    assert.throws(() => createRenderer({ WebGLRenderer: class { constructor() { throw new Error('Error creating WebGL context.'); } } }, {}), e => e.code === 'renderer-create' && /Error creating WebGL context/.test(e.message));
  } finally { delete globalThis.WebGL2RenderingContext; }
});

test('R3 classificazione dei guasti: causa esatta per ogni via verso il 2D (WebAssembly assente non fa perdere tempo con i livelli)', () => {
  const E = (message, code) => Object.assign(new Error(message), code ? { code } : {});
  assert.equal(rec.classify(E('x', 'no-webgl2'), 'startScene'), 'no-webgl2');
  assert.equal(rec.classify(E('x', 'renderer-create'), 'startScene'), 'renderer-create');
  assert.equal(rec.classify(E('THREE.GLTFLoader: setMeshoptDecoder must be called before loading compressed files'), 'glb'), 'no-wasm');
  assert.equal(rec.classify(E('Failed to fetch dynamically imported module: …/scene-3d-x.js'), 'import'), 'import');
  assert.equal(rec.classify(E('fetch for "…glb" responded with 404: Not Found'), 'glb'), 'asset-missing');
  assert.equal(rec.classify(E('Unexpected token \'<\', "<!DOCTYPE "... is not valid JSON'), 'glb'), 'asset-missing');
  assert.equal(rec.classify(E('network error'), 'glb'), 'glb');
  assert.equal(rec.classify(E('Cannot read properties of null'), 'onModel'), 'onModel');
  assert.equal(rec.classify(E('WebGL context lost'), 'context-lost'), 'context-lost');
  assert.equal(rec.classify(E('slow'), 'prepare'), 'processing-timeout');
  assert.equal(life(fakeStorage(), 'no-wasm').decision.action, 'flat');
  for (const cause of Object.keys(rec.CAUSE_TEXT)) assert.ok(rec.CAUSE_TEXT[cause].length > 10, cause);
});
