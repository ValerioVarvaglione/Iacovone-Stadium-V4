import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ease } from '../src/director.js';
const src = readFileSync(new URL('../src/scene-3d.js', import.meta.url), 'utf8');

test('intro V9: easing "reveal" parte da 0, arriva a 1, è monotona e termina con velocità nulla', () => {
  assert.equal(ease.reveal(0), 0); assert.ok(Math.abs(ease.reveal(1) - 1) < 1e-12);
  let previous = -1; for (let i = 0; i <= 200; i++) { const v = ease.reveal(i / 200); assert.ok(v >= previous - 1e-12, `non monotona a ${i}`); previous = v; }
  const slope = t => (ease.reveal(t + 1e-4) - ease.reveal(t - 1e-4)) / 2e-4;
  assert.ok(Math.abs(slope(1 - 1e-3)) < 0.02, 'deve fermarsi dolcemente');
  assert.ok(slope(0.002) > 0.4 && slope(0.002) < 1, 'parte già in movimento ma senza scatto');
});

test('intro V9: una sola sequenza di 3-4 s (desktop) e più corta su telefono, senza rotazione automatica né partenza da grande distanza', () => {
  const desktop = Number(/desktop: \{[^}]*duration: ([\d.]+)/.exec(src)[1]), phone = Number(/phone: \{[^}]*duration: ([\d.]+)/.exec(src)[1]);
  assert.ok(desktop >= 3 && desktop <= 4, `desktop ${desktop}`); assert.ok(phone >= 2.5 && phone < desktop, `phone ${phone}`);
  assert.ok(!/V\(-430, 250, 430\)/.test(src), 'la vecchia partenza a ~650 m non deve tornare');
  assert.ok(!/performance\.now\(\) \+ 7000/.test(src), 'nessuna auto-rotazione di 7 s dopo intro o ritorno');
  assert.match(src, /easing: ease\.reveal/);
});

test('intro V9: due archi distinti (desktop/telefono), partenza ravvicinata e arrivo sulla hero risolta', () => {
  const arcs = /INTRO_ARCS = \{[\s\S]*?\n\};/.exec(src)[0];
  const scale = key => Number(new RegExp(`${key}: \\{[^}]*scale0: ([\\d.]+)`).exec(arcs)[1]);
  assert.ok(scale('desktop') > 1 && scale('desktop') <= 1.3 && scale('phone') > 1 && scale('phone') < scale('desktop'));
  assert.match(src, /poseAt\(1\)/); assert.match(src, /CAMERA_FLOOR/);
});

test('intro V9: interrompibile con tocco, trascinamento e rotellina; non si ripete; rispetta prefers-reduced-motion', () => {
  assert.match(src, /INTRO_INPUTS = \['pointerdown', 'wheel', 'touchstart'\]/);
  assert.match(src, /function interruptIntro/);
  assert.match(src, /if \(introStarted \|\| !loaded/);                       // una sola volta per sessione
  assert.match(src, /params\.get\('intro'\) === '0' \|\| reduced/);
  assert.match(src, /camera\.lookAt\(plan\.start\.target\)/);                // orientamento di partenza = inquadratura iniziale
});
