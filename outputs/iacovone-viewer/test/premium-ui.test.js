import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createDirector, ease } from '../src/director.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const html = read('../index.html');
const css = read('../src/premium.css');
const tokens = read('../src/theme/tokens.css') + read('../src/theme/themes/taranto.js') + read('../src/theme/fonts.css');
const main = read('../src/main-premium.js');
const scene = read('../src/scene-3d.js');

test('il percorso espone i tre passi richiesti', () => {
  for (const label of ['Esplora lo stadio', 'Scegli il settore', 'Scegli i posti']) assert.ok(html.includes(label), label);
  assert.ok(!html.includes('data-exterior-view="field"'), 'nessuna modalità dedicata al Campo B');
});

test('design tokens: colori del club e Inter, nessun font condensato', () => {
  for (const hex of ['#122f4e', '#0e263e', '#980719', '#2569b2']) assert.ok(tokens.includes(hex), hex);
  assert.match(tokens, /Inter Variable/);
  assert.match(tokens, /Barlow Condensed/);                       // titoli: alternativa open source (OFL) al Bison del club, che non ha licenza web
  assert.ok(!/bebas|oswald|anton|bison/i.test(css.replace(/\/\*[\s\S]*?\*\//g, '') + html), 'font display non licenziato');
  assert.ok(!/font-family:[^;]*barlow/i.test(css), 'il carattere condensato non va usato direttamente nei componenti: solo via --font-heading');
  assert.match(tokens, /--text-body:\s*1\.125rem/);
});

test('i pulsanti sono a tinta unita (nessun gradiente) e il testo corrente è 18px+', () => {
  const buttonRules = css.match(/\.btn[^{]*\{[^}]*\}/g) ?? [];
  assert.ok(buttonRules.length > 0);
  for (const rule of buttonRules) assert.ok(!/gradient/.test(rule), rule);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});

test('nessun prezzo inventato e inventario dichiarato dimostrativo', () => {
  assert.ok(!/€|\bEUR\b|\beuro\b|acquista|posti rimasti/i.test(html));
  assert.ok(html.includes('Inventario dimostrativo'));
});

test('nessuna navigazione obbligatoria posto per posto e una sola CTA primaria per fase', () => {
  assert.ok(!/seat-prev|seat-next|stepSeat/.test(html + main));
  for (const section of [/<footer class="sheet-foot"[\s\S]*?<\/footer>/, /id="preview-bar"[\s\S]*?<\/section>/]) {
    const block = html.match(section)?.[0] ?? '';
    assert.equal((block.match(/class="btn primary"/g) ?? []).length, 1, String(section));
  }
  assert.equal((html.match(/class="btn primary"/g) ?? []).length, 2, 'esattamente una CTA primaria nel footer del pannello e una nella barra di anteprima');
});

test('la selezione dei posti non muove la camera: nessun go() nella toggle della mappa', () => {
  const booking = readFileSync(new URL('../src/booking-ui.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/seatmap.js', import.meta.url), 'utf8');
  assert.ok(!/go\(/.test(booking));
});

test('prefers-reduced-motion è gestito anche nella regia della camera', () => {
  assert.match(main, /prefers-reduced-motion: reduce/);
  assert.match(scene, /prefers-reduced-motion: reduce/);
  assert.match(scene, /reduced \? 0/);
});

test('il director non campiona mai la curva fuori da [0,1] (timestamp rAF precedente al volo)', () => {
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 1000);
  camera.position.set(0, 0, 100);
  const controls = { target: new THREE.Vector3(), update() {} };
  const director = createDirector({ camera, controls });
  director.fly({ position: new THREE.Vector3(50, 20, 0), target: new THREE.Vector3(), duration: 2, via: [new THREE.Vector3(80, 40, 60)], easing: ease.inOutCubic });
  assert.doesNotThrow(() => director.update(performance.now() - 500));
  assert.ok(Number.isFinite(camera.position.x));
  director.update(performance.now() + 5000);
  assert.equal(director.active, false);
});

test('i cambi istantanei (reduced motion) applicano i vincoli del nuovo passo prima di spostare la camera', () => {
  assert.match(scene, /if \(duration === 0\) applyConstraints\(toKey\); else releaseConstraints\(\)/);
});
