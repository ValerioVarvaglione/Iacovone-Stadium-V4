import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';

/* V10 regressione: nella visuale immersiva dal posto non resta NESSUN marker (anello, torus, fascio, evidenziazione), la selezione multipla resta
   memorizzata e gli indicatori tornano uscendo dalla visuale. ID e disponibilità dei posti non cambiano. */
const ctx = new Proxy(function () {}, { get: (t, k) => (k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 0 }) : () => {}), set: () => true });
const globalCanvas = () => ({ width: 0, height: 0, getContext: () => ctx });
globalThis.document ??= { createElement: globalCanvas };

const { createSeatRenderer } = await import('../src/seats.js');
const src = name => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');

function named(scene) { const out = []; scene.traverse(o => { if (o.name) out.push(o); }); return out; }

test('nessun oggetto marker senza depth test è aggiunto alla scena (anelli rossi sopra i seggiolini)', () => {
  const scene = new THREE.Scene();
  createSeatRenderer(scene);
  const overlays = [];
  scene.traverse(o => { if (o.material && o.material.depthTest === false) overlays.push(o.name || o.type); });
  assert.deepEqual(overlays, [], 'overlay con depthTest=false');
  assert.equal(named(scene).filter(o => o.name === 'SEAT_selection_eye').length, 0);
  assert.doesNotMatch(src('seats.js'), /SEAT_selection_eye|ringMesh/);
});

test('selezione multipla: nella visuale dal posto indicatori spenti, stato conservato, indicatori ripristinati uscendo', () => {
  const scene = new THREE.Scene();
  const r = createSeatRenderer(scene);
  const pick = r.seats.slice(100, 105);
  const before = pick.map(s => s.id);
  r.setSelection(pick);
  assert.equal(r.selectionShown, true, 'fuori dalla visuale i posti scelti sono evidenziati');
  r.setSelectionVisible(false);                                   // ingresso nell'anteprima immersiva
  assert.equal(r.selectionShown, false, 'selezione nascosta nella visuale dal posto');
  assert.equal(r.markerShown, false);
  assert.deepEqual(r.selectedSeats().map(s => s.id), before, 'la selezione resta memorizzata');
  r.setSelection(pick.slice(0, 3));                               // cambio selezione mentre si è nella visuale
  assert.equal(r.selectionShown, false, 'ancora nascosta se la selezione cambia dentro la visuale');
  r.setSelectionVisible(true);                                    // ritorno alla vista appropriata
  assert.equal(r.selectionShown, true, 'indicatori ripristinati');
  assert.deepEqual(r.selectedSeats().map(s => s.id), before.slice(0, 3));
});

test('ID e disponibilità dei posti non sono toccati dalla gestione dei marker', () => {
  const r = createSeatRenderer(new THREE.Scene());
  const ids = r.seats.map(s => s.id);
  assert.equal(new Set(ids).size, ids.length);
  r.setSelection(r.seats.slice(0, 10)); r.setSelectionVisible(false); r.setSelectionVisible(true);
  assert.deepEqual(r.seats.map(s => s.id), ids);
  assert.ok(r.seats.every(s => s.status === undefined || typeof s.status === 'string'));
});

test('scene-3d: ogni ingresso nella visuale dal posto spegne i marker e ogni cambio selezione rispetta la vista', () => {
  const scene = src('scene-3d.js');
  assert.match(scene, /seats\.setSelectionVisible\(toKey !== 'eye'\)/, 'camera key eye → spento');
  assert.equal((scene.match(/previewSeat = seat; seats\.setSelectionVisible\(false\)/g) || []).length, 2, 'switchPreviewSeat e glideToSeat');
  assert.match(scene, /seats\.setSelection\(list\); seats\.setSelectionVisible\(camKey\(\) !== 'eye'\)/, 'setSelection da UI');
});
