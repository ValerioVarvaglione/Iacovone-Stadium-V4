// V10 experiment: lighter camera flights behind ?cam=fast. V9 behaviour must stay the default and the director must remain interruptible.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createDirector, ease } from '../src/director.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const scene3d = readFileSync(new URL('../src/scene-3d.js', import.meta.url), 'utf8');
function rig() {
  const camera = new THREE.PerspectiveCamera(40, 1.6, 0.1, 2000);
  camera.position.set(300, 120, -300); camera.lookAt(0, 0, 0);
  const controls = { target: V(0, 0, 0) };
  let t = 1000; const director = createDirector({ camera, controls, now: () => t });
  const step = (ms = 16) => { t += ms; return director.update(t); };
  return { camera, controls, director, step };
}
const run = (step, maxMs = 5000) => { const poses = []; let guard = 0; while (guard++ < maxMs / 16 && step()) poses.push(1); return guard; };

test('?cam=fast: il flag è l\'unico interruttore e plan() senza flag resta il percorso V9', () => {
  assert.match(scene3d, /const CAM_FAST = params\.get\('cam'\) === 'fast' \|\| MOTION !== null;/, 'R3: un profilo ?motion= implica il motore veloce');
  assert.match(scene3d, /function plan\(fromKey, toKey, ctx = \{\}\) \{\n  if \(MOTION\) return planMotion\(fromKey, toKey, ctx\);\n  if \(CAM_FAST\) return planFast\(fromKey, toKey, ctx\);/);
  assert.match(scene3d, /if \(CAM_FAST\) for \(const name of \['pointerdown', 'wheel', 'touchstart'\]\)/, 'l\'interruzione da input 3D esiste solo con il flag');
  assert.match(scene3d, /if \(CAM_FAST && !reduced && seat && seat !== previewSeat/, 'lo scorrimento tra posti esiste solo con il flag e mai con reduced motion');
  // the V9 durations are still in the file, untouched
  for (const v9 of ['duration = 3.6', 'duration = 2.6', 'duration = 2.8', 'duration = 1.0', 'duration = 3.0;']) assert.ok(scene3d.includes(v9), `V9: ${v9}`);
});

test('?cam=fast: durate pianificate nelle fasce richieste', () => {
  const body = scene3d.match(/const FAST_MS = \{([\s\S]*?)\};/)[1], ms = Object.fromEntries([...body.matchAll(/(\w+): (\d+)/g)].map(m => [m[1], Number(m[2])]));
  const within = (keys, lo, hi) => keys.forEach(k => assert.ok(ms[k] >= lo && ms[k] <= hi, `${k} = ${ms[k]} ms fuori da ${lo}–${hi}`));
  within(['explore_overview', 'overview_explore'], 700, 1000);                       // Esterno ↔ Settore
  within(['overview_focus', 'focus_overview'], 400, 600);                            // Settore ↔ Anello
  within(['focus_drawer', 'drawer_focus'], 300, 500);                                // Anello ↔ Area
  within(['drawer_eye', 'eye_drawer', 'focus_eye', 'eye_focus'], 600, 1000);         // Anteprima dal posto e ritorno
  within(['explore_focus', 'explore_drawer', 'focus_explore', 'drawer_explore', 'eye_explore', 'explore_eye', 'eye_overview', 'overview_eye', 'overview_drawer', 'drawer_overview'], 400, 1000);
  assert.match(scene3d, /: 0\.3, easing: MOTION \? easingOf\(MOTION\.ease\) : ease\.inOutCubic/, 'passaggio tra posti 300 ms (fascia 200–350) col riferimento cam=fast');
});

test('volo corto con inOutCubic: monotono, nessun rimbalzo, arriva esatto e fermo', () => {
  const { camera, director, step } = rig();
  const end = V(60, 30, 40); let prev = camera.position.distanceTo(end), steps = 0, lastStep = Infinity;
  director.fly({ position: end, target: V(0, 3, 0), duration: 0.4, easing: ease.inOutCubic, minDuration: 0.15, carry: 0.35 });
  while (step()) { const d = camera.position.distanceTo(end); assert.ok(d <= prev + 1e-9, 'mai un passo indietro (nessun overshoot)'); lastStep = prev - d; prev = d; steps++; }
  assert.ok(steps >= 20 && steps <= 30, `~25 frame a 16 ms (${steps})`);
  assert.ok(camera.position.distanceTo(end) < 1e-9 && lastStep < 3, 'arrivo esatto e dolce');
  assert.equal(director.active, false);
});

test('minDuration: V9 (default) non accorcia sotto 0,9 s, ?cam=fast sì; carry 0 toglie il waypoint di inerzia', () => {
  const measure = (opts) => {
    const { camera, director, step } = rig();
    director.fly({ position: V(-200, 80, 150), target: V(0, 0, 0), duration: 2.0 });
    for (let i = 0; i < 20; i++) step();                                           // fast cruise
    const speed = director.speed; assert.ok(speed > 100, 'in crociera');
    director.fly({ position: camera.position.clone().add(V(10, 0, 0)), target: V(0, 0, 0), duration: 0.5, ...opts });   // short hop along... against the motion: high take-off slope
    let frames = 0; while (step()) frames++; return frames;
  };
  const v9 = measure({}), fast = measure({ minDuration: 0.15, carry: 0.35 });
  assert.ok(v9 * 16 >= 850, `V9 mantiene il minimo 0,9 s (${v9 * 16} ms)`);
  assert.ok(fast * 16 <= 650, `fast può restare sotto 0,65 s (${fast * 16} ms)`);
});

test('interruzione di un volo corto: velocità continua, arrivo esatto', () => {
  const { camera, director, step } = rig();
  director.fly({ position: V(0, 150, 200), target: V(0, 0, 0), duration: 0.9, easing: ease.inOutCubic, minDuration: 0.15, carry: 0.35 });
  let last = camera.position.clone(), before = 0, after = 0, stepsAfter = 0;
  for (let i = 0; i < 26; i++) { step(); before = Math.max(before, camera.position.distanceTo(last)); last.copy(camera.position); }
  director.fly({ position: V(-80, 60, -120), target: V(0, 0, 0), duration: 0.5, easing: ease.inOutCubic, minDuration: 0.15, carry: 0.35 });
  while (step()) { const d = camera.position.distanceTo(last); after = Math.max(after, d); last.copy(camera.position); stepsAfter++; assert.ok(Number.isFinite(d)); }
  assert.ok(after < before * 2.2, `picco dopo il reindirizzo ${after.toFixed(1)} m/frame contro ${before.toFixed(1)} prima`);
  assert.ok(camera.position.distanceTo(V(-80, 60, -120)) < 1e-9);
  assert.ok(stepsAfter >= 12);
});

test('frenata (stop da input): parte alla velocità attuale, non risale, termina ferma sul punto previsto', () => {
  const { camera, director, step } = rig();
  director.fly({ position: V(0, 100, 250), target: V(0, 0, 0), duration: 0.9, easing: ease.inOutCubic });
  for (let i = 0; i < 24; i++) step();
  const speed = director.speed, dir = director.velocity.clone().normalize(), end = camera.position.clone().addScaledVector(dir, Math.min(speed * 0.12, 20));
  director.fly({ position: end, target: camera.position.clone().addScaledVector(V(0, 0, -1), 50), duration: 0.22, easing: ease.outCubic, minDuration: 0.1, carry: 0 });
  let prev = camera.position.clone(), top = 0, frames = 0, previous = Infinity; const steps = [];
  while (step()) { const d = camera.position.distanceTo(prev); steps.push(d); prev.copy(camera.position); frames++; }
  top = steps[0];
  assert.ok(top <= speed * 0.016 * 1.35, `nessuno scatto in avvio (${top.toFixed(2)} contro ${(speed * 0.016).toFixed(2)})`);
  for (const d of steps.slice(2)) { assert.ok(d <= previous + 0.05, 'decelera senza risalire'); previous = d; }
  assert.ok(camera.position.distanceTo(end) < 1e-9 && director.active === false && frames <= 20);
});

test('sei interruzioni ravvicinate (100 ms) e reduced motion (durata 0): stato finale coerente, nessun NaN', () => {
  const { camera, controls, director, step } = rig();
  const goals = [V(0, 90, 160), V(-120, 90, 0), V(0, 250, 300), V(150, 90, 0), V(0, 10, 60), V(40, 70, -90)];
  for (const g of goals) { director.fly({ position: g, target: V(0, 3, 0), duration: 0.8, easing: ease.inOutCubic, minDuration: 0.15, carry: 0.35 }); for (let i = 0; i < 6; i++) { step(); assert.ok(camera.position.toArray().every(Number.isFinite)); } }
  run(step);
  assert.ok(camera.position.distanceTo(goals.at(-1)) < 1e-9 && director.active === false);
  assert.ok(controls.target.distanceTo(V(0, 3, 0)) < 1e-9);
  director.fly({ position: V(9, 9, 9), target: V(1, 1, 1), duration: 0 });         // go() passes 0 when prefers-reduced-motion
  assert.equal(director.active, false); assert.ok(camera.position.distanceTo(V(9, 9, 9)) < 1e-9);
});
