import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/* Evidence recorded by scripts/v9/memory-cycles.mjs (20 automated cycles Esterno -> Settore -> Area -> Posti -> Anteprima -> Esterno, full GC before every reading).
   Re-run it after any change to loading/disposal and commit the new JSON; this test fails if the committed evidence shows growth. */
for (const name of ['desktop', 'mobile']) {
  test(`V9 memoria (${name}): 20 cicli di navigazione senza crescita di geometrie, texture, programmi o heap`, () => {
    const r = JSON.parse(readFileSync(new URL(`../../../docs/v9/perf/memory-cycles-${name}.json`, import.meta.url), 'utf8'));
    assert.ok(r.cycles >= 20 && r.rows.length >= 20, `cicli: ${r.cycles}`);
    assert.equal(r.summary.geometriesDelta, 0, 'geometrie'); assert.equal(r.summary.texturesDelta, 0, 'texture'); assert.equal(r.summary.programsDelta, 0, 'programmi shader');
    assert.ok(r.summary.heapDeltaMB < 5, `heap +${r.summary.heapDeltaMB} MB dopo GC`);
    assert.match(r.gpu, /./, 'GPU registrata nel report');
  });
}
