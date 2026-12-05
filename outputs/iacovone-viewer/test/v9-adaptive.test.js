import test from 'node:test';
import assert from 'node:assert/strict';
import { QualityGovernor, initialProfile, RULES, DPR_CAP } from '../src/adaptive-quality.js';

const feed = (g, ms, n = RULES.WINDOW) => { for (let i = 0; i < n; i++) g.observe(ms); };
const run = (g, ms, now, busy = false) => { feed(g, ms); return g.evaluate({ now, busy }); };

test('V9 adaptive: profilo iniziale prudente su hardware modesto e telefoni', () => {
  assert.equal(initialProfile({ deviceMemory: 4 }), 'LOW');
  assert.equal(initialProfile({ hardwareConcurrency: 4 }), 'LOW');
  assert.equal(initialProfile({ deviceMemory: 6, coarsePointer: true, shortSide: 390 }), 'LOW');
  assert.equal(initialProfile({ deviceMemory: 8, hardwareConcurrency: 8 }), 'MEDIUM');
});

test('V9 adaptive: nessuna decisione senza finestra piena, durante un volo o a scheda nascosta', () => {
  const g = new QualityGovernor({ devicePixelRatio: 2 });
  feed(g, 50, RULES.WINDOW - 1); assert.equal(g.evaluate({ now: 1e5 }), null);
  g.observe(50); assert.equal(g.evaluate({ now: 1e5, busy: true }), null, 'volo in corso: nessun cambio');
  assert.ok(g.evaluate({ now: 1e5 }), 'finita la camera, la finestra conservata decide');
});

test('V9 adaptive: frame lenti abbassano prima il DPR, poi il profilo, mai sotto LOW', () => {
  const g = new QualityGovernor({ profile: 'MEDIUM', devicePixelRatio: 2 });
  assert.equal(g.dpr, 1.5);
  assert.deepEqual(run(g, 45, 1e4)?.dpr, 1.25);
  assert.equal(run(g, 45, 2e4).dpr, 1);
  const down = run(g, 45, 3e4); assert.equal(down.profile, 'LOW'); assert.equal(down.dpr, 1);
  assert.equal(run(g, 45, 4e4), null, 'già al minimo: niente da cedere');
  assert.equal(g.profile, 'LOW');
});

test('V9 adaptive: la salita richiede finestre buone consecutive e un intervallo di raffreddamento', () => {
  const g = new QualityGovernor({ profile: 'MEDIUM', devicePixelRatio: 2 });
  run(g, 45, 1e4);                                                           // dpr 1.25
  assert.equal(run(g, 10, 1.5e4), null, 'prima finestra buona: attesa');
  assert.equal(run(g, 10, 1.6e4), null, 'seconda buona ma dentro il raffreddamento (8 s)');
  const up = run(g, 10, 2.2e4); assert.equal(up?.dpr, 1.5, 'dopo il raffreddamento torna al DPR massimo');
  assert.equal(run(g, 20, 3e4), null, 'zona grigia (15-30 ms): nessun cambio, azzera la serie');
});

test('V9 adaptive: AUTO non supera HIGH e un profilo appena lasciato è bloccato (niente rimbalzo)', () => {
  const g = new QualityGovernor({ profile: 'MEDIUM', ceiling: 'HIGH', devicePixelRatio: 2 });
  let t = 0; const step = (ms) => run(g, ms, (t += 2e4));
  step(10); const up = step(10); assert.equal(up?.profile, 'HIGH');
  assert.equal(step(10), null); assert.equal(step(10), null); assert.equal(g.profile, 'HIGH', 'ULTRA solo su scelta manuale');
  // heavy view: drop HIGH -> MEDIUM, then the good windows must not bring HIGH back before the block expires
  for (let i = 0; i < 8 && g.profile === 'HIGH'; i++) step(50);                         // DPR 2 -> 1 first (4 steps), then the profile
  assert.equal(g.profile, 'MEDIUM');
  const at = t; assert.ok(g.isBlocked('HIGH', at));
  for (let i = 0; i < 4; i++) { step(10); assert.equal(g.profile, 'MEDIUM', `in blocco: nessuna salita di profilo (t=${t})`); if (t - at >= 59e3) break; }
});

test('V9 adaptive: dopo MAX_REPEATS cadute da uno stesso profilo il blocco è permanente nella sessione', () => {
  const g = new QualityGovernor({ profile: 'HIGH', ceiling: 'HIGH', devicePixelRatio: 2, rules: { COOLDOWN_MS: 0, BLOCK_MS: 1 } });
  let t = 0;
  for (let round = 0; round < RULES.MAX_REPEATS; round++) {
    for (let i = 0; i < 6 && g.profile === 'HIGH'; i++) run(g, 50, t += 10);
    assert.equal(g.profile, 'MEDIUM');
    for (let i = 0; i < 12 && g.profile !== 'HIGH'; i++) { run(g, 10, t += 1e6); if (round === RULES.MAX_REPEATS - 1) break; }
  }
  assert.equal(g.isBlocked('HIGH', t + 1e12), true);
});

test('V9 adaptive: il DPR non supera mai il tetto del profilo né il DPR del dispositivo', () => {
  const g = new QualityGovernor({ profile: 'LOW', devicePixelRatio: 3 });
  assert.equal(g.dpr, DPR_CAP.LOW);
  const g2 = new QualityGovernor({ profile: 'HIGH', devicePixelRatio: 1 });
  assert.equal(g2.dpr, 1);
});
