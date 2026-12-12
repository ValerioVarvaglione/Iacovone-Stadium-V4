// R2 · UX consistency (docs/v10/r2/UX.md): header stepper and panel say the same thing in every phase of the path
// Esterno → Settore → Anello → Area → Posti → Anteprima; the outline is drawn at the height of the real seat rows; the selection is the user's
// and survives view changes without touching ids or availability. Nothing is rendered: pure functions + the shipped markup/source.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STEPS, STEP_COUNT, STEP_LABEL, stepNumber, stepperState } from '../src/ui/steps.js';
import { createSeatLayout } from '../src/seat-layout.js';
import { createSeatIndex } from '../src/seat-map-model.js';
import { createDemoInventoryProvider, SeatStatus } from '../src/inventory.js';
import { createSelection } from '../src/selection.js';
import { sectorFootprints, contourHeights } from '../src/sector-geometry.js';
import { planAreas, areaFootprint } from '../src/areas.js';

const read = name => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const html = read('index.html'), main = read('src/main-premium.js'), booking = read('src/booking-ui.js'), css = read('src/premium.css');
const seats = createSeatLayout(), index = createSeatIndex(seats);

/* Every phase of the path: what the page is showing → the step number both the header and the panel must show. */
const PHASES = [
  { name: 'Esterno', step: 'explore', bookingView: 'area', key: 'explore', n: 1 },
  { name: 'Settore (scelta)', step: 'sector', bookingView: 'area', key: 'sector', n: 2 },
  { name: 'Anello', step: 'sector', bookingView: 'area', key: 'focus', n: 2 },
  { name: 'Area', step: 'seats', bookingView: 'area', key: 'seats', n: 3 },
  { name: 'Posti (mappa)', step: 'seats', bookingView: 'map', key: 'seats', n: 4 },
  { name: 'Riepilogo', step: 'seats', bookingView: 'summary', key: 'seats', n: 4 },
  { name: 'Fatto', step: 'seats', bookingView: 'done', key: 'seats', n: 4 },
  { name: 'Anteprima', step: 'seats', bookingView: 'map', key: 'preview', n: 4 },
  { name: 'Anteprima aperta dalla scelta area', step: 'seats', bookingView: 'area', key: 'preview', n: 4 },
];

test('il passo mostrato dipende solo dalla fase: 1 Esterno · 2 Settore/Anello · 3 Area · 4 Posti/Riepilogo/Anteprima', () => {
  for (const p of PHASES) assert.equal(stepNumber(p), p.n, p.name);
});

test('stepper dell’header: stesso numero di passi, stesso ordine e stesse etichette del percorso del pannello', () => {
  const buttons = [...html.matchAll(/<button type="button" data-step-btn="(\w+)"[^>]*><b>(\d)<\/b><span>([^<]+)<\/span><\/button>/g)].map(m => ({ key: m[1], n: Number(m[2]), label: m[3] }));
  assert.equal(buttons.length, STEP_COUNT);
  assert.deepEqual(buttons.map(b => b.key), STEPS.map(s => s.key));
  assert.deepEqual(buttons.map(b => b.n), [1, 2, 3, 4]);
  for (const b of buttons) assert.equal(b.label, STEP_LABEL[b.key], `etichetta del passo ${b.n}`);
  const segments = html.match(/<div class="sheet-progress"[^>]*>(.*?)<\/div>/s)[1].match(/<i>/g) ?? [];
  assert.equal(segments.length, STEP_COUNT, 'la barra di avanzamento del pannello ha un segmento per passo');
  assert.doesNotMatch(main + booking + html, /di 3\b/);
});

test('stato dello stepper: un solo passo corrente, i precedenti completati, i successivi da fare', () => {
  for (const p of PHASES) {
    const states = stepperState(p.n);
    assert.equal(states.filter(s => s.status === 'current').length, 1, p.name);
    assert.equal(states.find(s => s.status === 'current').n, p.n, p.name);
    assert.ok(states.filter(s => s.n < p.n).every(s => s.status === 'done'), p.name);
    assert.ok(states.filter(s => s.n > p.n).every(s => s.status === 'todo'), p.name);
    for (const s of states) assert.match(s.aria, new RegExp(`^Passo ${s.n} di ${STEP_COUNT}: ${s.label}`));
  }
});

test('il pannello dice "Passo n di 4" con lo stesso n dello stepper in ogni vista (sorgente + intestazioni reali)', () => {
  // header texts of the page views (main-premium.js headerFor) and of the seat step (booking-ui.js header)
  const eyebrows = [
    ['explore', /key === 'explore'\) return \{ eyebrow: 'Passo (\d) di 4'/, 1],
    ['sector', /key === 'sector'\) return \{ eyebrow: 'Passo (\d) di 4'/, 2],
    ['focus', /key === 'focus'\) return \{ eyebrow: 'Passo (\d) di 4 · Anello'/, 2],
  ];
  for (const [name, re, n] of eyebrows) assert.equal(Number(main.match(re)?.[1]), n, `intestazione ${name}`);
  assert.match(booking, /if \(n === 'area'\) return \{ eyebrow: `Passo 3 di 4 · \$\{where\}`/);
  assert.match(booking, /if \(n === 'map'\) return \{ eyebrow: `Passo 4 di 4 · \$\{where\}`/);
  assert.match(booking, /eyebrow: `Passo 4 di 4 · \$\{n === 'summary'/);
  assert.match(html, /id="preview-eyebrow">Passo 4 di 4 · Anteprima</, 'la barra dell’anteprima dal posto è il passo 4');
  // the progress bar and the stepper are driven by the SAME number
  assert.match(main, /const stepNo = stepNumber\(key\);\s*els\.progress\.dataset\.step = String\(stepNo\);/);
  assert.match(main, /syncStepper\(stepNo\)/);
});

test('i pulsanti dello stepper portano al passo che dichiarano (e il passo 4 senza area passa dalla scelta area)', () => {
  const handler = main.slice(main.indexOf("$$('[data-step-btn]').forEach(button => button.addEventListener"), main.indexOf('els.cta1.addEventListener'));
  assert.match(handler, /target === 'area' \|\| target === 'seats'/);
  assert.match(handler, /bookingView: target === 'area' \|\| needArea \? 'area' : 'map'/);
  assert.match(handler, /needArea = target === 'seats' && !\(booking\.sector === state\.sector && booking\.area\)/);
  assert.match(handler, /target === 'sector'\) go\('sector'\); else go\('explore'\)/);
});

test('stepper su schermi medi: restano visibili i 4 numeri, l’etichetta solo del passo corrente (nessuna collisione con il marchio)', () => {
  assert.match(css, /@media \(min-width: 900px\) and \(max-width: 1279px\) \{ \.stepper button:not\(\[aria-current='step'\]\) span \{ display: none; \}/);
  assert.match(css, /\.stepper button\[data-done\] b/);
});

test('uscire dall’anteprima torna alla mappa (o al riepilogo da cui si è partiti), mai alla scelta dell’area', () => {
  assert.match(main, /const leavePreview = \(\) => go\('seats', \{ sector: state\.sector, view: 'map', bookingView: booking\.view === 'summary' \? 'summary' : 'map' \}\)/);
  assert.match(main, /if \(key === 'preview'\) leavePreview\(\);/);
  assert.match(main, /\$\('#preview-back'\)\.addEventListener\('click', leavePreview\)/);
});

test('contorni: ogni vertice ha l’altezza reale del suo posto (le file salgono: un piano unico galleggiava fino a 3–8 m)', () => {
  const fps = sectorFootprints(seats);
  let maxDev = 0;
  for (const sector of Object.keys(fps)) for (const level of ['all', 'L', 'U']) {
    const fp = fps[sector][level];
    assert.equal(fp.heights.length, fp.points.length, `${sector}/${level}`);
    const byXZ = new Map(seats.map(s => [`${s.x},${s.z}`, s.y]));
    fp.points.forEach(([x, z], i) => { assert.equal(fp.heights[i], byXZ.get(`${x},${z}`), `${sector}/${level} vertice ${i}`); maxDev = Math.max(maxDev, Math.abs(fp.heights[i] - fp.y)); });
  }
  assert.ok(maxDev > 3, `la misura è sensibile: lo scarto dal piano medio arriva a ${maxDev.toFixed(1)} m`);
  const area = planAreas(seats, 'north', 'L').areas[2], afp = areaFootprint(area, index);
  assert.equal(afp.heights.length, afp.points.length);
  assert.deepEqual(contourHeights([[1e6, 1e6]], seats.slice(0, 3)), [seats.slice(0, 3).reduce((s, x) => s + x.y, 0) / 3], 'punto non-posto: altezza media (mai NaN)');
  // the page projects every vertex at its own height
  assert.match(main, /tmp\.set\(x, heights\?\.\[i\] \?\? y, z\)/);
  assert.equal((main.match(/projectPoints\([^)]*fp\.heights\)|all\.heights\)/g) ?? []).length, 3, 'settore, anello e area usano le altezze dei vertici');
});

test('selezione: appartiene all’utente, sopravvive ai cambi di vista e non cambia disponibilità né id dei posti', () => {
  const provider = createDemoInventoryProvider({ seats }), selection = createSelection({ provider, index });
  const available = sector => seats.filter(s => s.sector === sector && provider.statusOf(s.id) === SeatStatus.AVAILABLE);
  const before = new Map(seats.map(s => [s.id, provider.statusOf(s.id)])), summaryBefore = JSON.stringify(provider.summary({}));
  const picked = [available('north')[40], available('north')[41], available('west')[200], available('east')[300]].map(s => s.id);
  picked.forEach(id => assert.equal(selection.toggle(id).ok, true));
  let events = 0; selection.subscribe(() => events++);
  // what a change of view / day-night / return to Esterno does to the selection: nothing (the UI never calls clear or replace for them)
  for (const src of [main, booking]) {
    for (const forbidden of [/selection\.clear\(\)/g]) {
      const uses = [...src.matchAll(forbidden)].length;
      assert.ok(uses <= 1, 'selection.clear() solo per «Nuova selezione»');
    }
  }
  assert.match(main + booking, /else \{ selection\.clear\(\); setView\('area'\); \}/, 'l’unico azzeramento è «Nuova selezione»');
  assert.doesNotMatch(main.slice(main.indexOf("$('#tod').addEventListener"), main.indexOf('const toggleInfo')), /selection/, 'il cambio giorno/notte non tocca la selezione');
  assert.deepEqual(selection.ids(), picked);
  assert.equal(events, 0);
  assert.deepEqual(selection.seats().map(s => s.id), picked, 'le posizioni dei posti scelti sono quelle del layout');
  for (const s of seats) assert.equal(provider.statusOf(s.id), before.get(s.id), `disponibilità invariata: ${s.id}`);
  assert.equal(JSON.stringify(provider.summary({})), summaryBefore);
  assert.equal(new Set(seats.map(s => s.id)).size, seats.length, 'id univoci');
});

test('la selezione mostrata nel 3D segue quella dell’utente ma resta spenta nella visuale dal posto', () => {
  assert.match(main, /selection\.subscribe\(\(\) => \{ renderFooter\(\); scene\?\.setSelection\(selection\.seats\(\)\);/);
  assert.match(main, /scene\.setSelection\(selection\.seats\(\)\);\s*render\(\);/, 'al termine del caricamento del modello gli indicatori riflettono la selezione già fatta');
  assert.match(read('src/scene-3d.js'), /setSelection\(list\) \{ if \(!seats\) return; seats\.setSelection\(list\); seats\.setSelectionVisible\(camKey\(\) !== 'eye'\)/);
});
