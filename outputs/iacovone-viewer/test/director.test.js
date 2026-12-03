import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createDirector, speedProfile, MAX_TAKEOFF_SLOPE } from '../src/director.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
function rig() {
  const camera = new THREE.PerspectiveCamera(40, 1.6, 0.1, 2000);
  camera.position.set(300, 120, -300); camera.lookAt(0, 0, 0);
  const controls = { target: V(0, 0, 0) };
  let t = 1000; const clock = () => t;
  const director = createDirector({ camera, controls, now: clock });
  const step = (ms = 16) => { t += ms; return director.update(t); };
  return { camera, controls, director, step, time: () => t };
}

test('profilo di velocità: parte alla pendenza ereditata, arriva fermo, resta monotono', () => {
  for (const m0 of [0, 1, MAX_TAKEOFF_SLOPE]) {
    assert.equal(speedProfile(0, m0), 0);
    assert.equal(speedProfile(1, m0), 1);
    let prev = 0;
    for (let i = 1; i <= 200; i++) { const s = speedProfile(i / 200, m0); assert.ok(s >= prev - 1e-12, `monotono con m0=${m0}`); prev = s; }
    assert.ok(Math.abs((speedProfile(1, m0) - speedProfile(0.999, m0)) / 0.001) < 0.05, 'velocità finale ~0');
  }
});

test('volo: arriva esattamente a posizione, target e fov di destinazione', () => {
  const { camera, controls, director, step } = rig();
  director.fly({ position: V(60, 30, 40), target: V(1, 2, 3), aim: V(5, 2, 3), fov: 55, duration: 1.5, via: [V(200, 120, 0)] });
  let guard = 0; while (step() && guard++ < 500);
  assert.equal(director.active, false);
  assert.ok(camera.position.distanceTo(V(60, 30, 40)) < 1e-9);
  assert.ok(controls.target.distanceTo(V(1, 2, 3)) < 1e-9);
  assert.equal(camera.fov, 55);
  const forward = V(0, 0, -1).applyQuaternion(camera.quaternion);
  assert.ok(forward.angleTo(V(5, 2, 3).sub(V(60, 30, 40)).normalize()) < 1e-6, 'orientamento finale verso aim');
});

test('interruzione: la velocità resta continua (nessuno stop, nessun salto)', () => {
  const { camera, director, step } = rig();
  director.fly({ position: V(60, 20, 0), target: V(0, 0, 0), fov: 40, duration: 2.4 });
  for (let i = 0; i < 40; i++) step();
  const before = director.speed, p0 = camera.position.clone();
  assert.ok(before > 20, `in volo (${before.toFixed(1)} m/s)`);
  director.fly({ position: V(-120, 40, 80), target: V(0, 0, 0), fov: 40, duration: 2.0 });
  step();
  const jump = camera.position.distanceTo(p0) / 0.016;
  assert.ok(jump > before * 0.5, `non si ferma dopo l'interruzione (${jump.toFixed(1)} vs ${before.toFixed(1)} m/s)`);
  assert.ok(jump < before * 1.6, 'non accelera di scatto');
});

test('rotazione: nessun salto angolare tra fotogrammi consecutivi, nemmeno interrompendo il volo', () => {
  const { camera, director, step } = rig();
  director.fly({ position: V(80, 10, 0), target: V(0, 4, 0), aim: V(-20, 2, 0), fov: 60, duration: 3, via: [V(140, 60, 80)], subject: V(0, 3, 0), frame: 0.7 });
  let last = camera.quaternion.clone(), worst = 0;
  const frame = () => { step(); worst = Math.max(worst, camera.quaternion.angleTo(last)); last.copy(camera.quaternion); };
  for (let i = 0; i < 90; i++) frame();
  director.fly({ position: V(300, 150, -300), target: V(0, 0, 0), fov: 30, duration: 3, subject: V(0, 3, 0), frame: 0.7 });   // inversione
  let guard = 0; while (director.active && guard++ < 600) frame();
  assert.ok(THREE.MathUtils.radToDeg(worst) < 4, `massimo ${THREE.MathUtils.radToDeg(worst).toFixed(2)}° per fotogramma`);
});

test('il volo dura quanto richiesto indipendentemente dal frame rate', () => {
  for (const frameMs of [8, 16, 66]) {
    const { director, step, time } = rig(); const t0 = time();
    director.fly({ position: V(0, 50, 0), target: V(0, 0, 0), fov: 40, duration: 2 });
    let guard = 0; while (step(frameMs) && guard++ < 2000);
    assert.ok(Math.abs(time() - t0 - 2000) <= 2 * frameMs, `a ${frameMs} ms/frame`);
  }
});

test('flight a durata zero è istantaneo e lascia il director a riposo', () => {
  const { camera, director } = rig();
  let done = false;
  director.fly({ position: V(10, 10, 10), target: V(0, 0, 0), fov: 50, duration: 0, onDone: () => { done = true; } });
  assert.equal(director.active, false); assert.ok(done);
  assert.ok(camera.position.distanceTo(V(10, 10, 10)) < 1e-9);
});
