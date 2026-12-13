import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSeatLayout } from '../../src/seat-layout.js';
import { createSeatStore, Status } from '../../src/next/core/seat-store.js';
import { createGrid } from '../../src/next/core/spatial-grid.js';
import { createCpuPicker } from '../../src/next/core/pick-cpu.js';
import { createSelectionStore } from '../../src/next/core/selection-store.js';
import { IACOVONE, applyInventory } from '../../src/next/core/stadium-config.js';

const seats = createSeatLayout(); const store = createSeatStore(seats, { sectors: IACOVONE.sectors, tiers: IACOVONE.tiers });
const provider = IACOVONE.statusProvider(seats); applyInventory(store, IACOVONE, provider);

test('store keeps the R3 inventory: 15,512 unique ids, order and coordinates unchanged', () => {
  assert.equal(store.count, 15512); assert.equal(new Set(store.ids).size, 15512);
  for (const i of [0, 777, 9999, 15511]) { assert.equal(store.ids[i], seats[i].id); assert.ok(Math.abs(store.x[i] - seats[i].x) < 1e-3 && Math.abs(store.z[i] - seats[i].z) < 1e-3); assert.equal(store.indexOf(seats[i].id), i); }
  assert.equal(store.indexOf('L-16-0089') >= 0, true);
});
test('statuses mirror the inventory provider, including the 44 scoreboard-bay seats (22 per board; BLOCKED, ids kept)', () => {
  let blockedBay = 0; for (let i = 0; i < store.count; i++) { if (provider.reasonOf(store.ids[i])) { blockedBay++; assert.equal(store.status[i], Status.BLOCKED); } }
  assert.equal(blockedBay, 44);   // measured: SE 22 + NE 22 (HANDOVER/PROGRESS said 34: wrong, corrected in docs/next-experience/NX0_ARCHITETTURA.md)
});
test('adjacency: block() grows inside one row and never crosses an aisle or the row end', () => {
  const i = store.indexOf('L-10-0030'); const b = store.block(i, 4); assert.equal(b.length, 4); assert.ok(b.every(k => store.laneOf[k] === store.laneOf[i]));
  for (let k = 1; k < b.length; k++) assert.ok(store.adjacent(b[k - 1], b[k]));
  const first = store.lanes[0].items[0]; assert.equal(store.step(first, -1), -1);
});
test('grid queryBox returns a superset of the exact box', () => {
  const g = createGrid(store.x, store.z, store.count, 6), out = []; g.queryBox(-10, 30, 10, 45, out); const set = new Set(out);
  for (let i = 0; i < store.count; i++) if (store.x[i] >= -10 && store.x[i] <= 10 && store.z[i] >= 30 && store.z[i] <= 45) assert.ok(set.has(i), `missing ${store.ids[i]}`);
  assert.ok(out.length < store.count / 5);
});
test('CPU picker: grid strategy equals brute force; the picked seat projects under the pointer', () => {
  const g = createGrid(store.x, store.z, store.count, 6), pk = createCpuPicker(store, g);
  const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 900); cam.position.set(-60, 30, -5); cam.lookAt(-10, 6, 40); cam.updateMatrixWorld(); const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements;
  const W = 1280, H = 720; let mismatches = 0, hits = 0;
  for (let k = 0; k < 400; k++) { const px = (k * 97) % W, py = (k * 53) % H; const a = pk.pickBrute(vp, W, H, px, py), b = pk.pickGrid(vp, W, H, px, py); if (a.index !== b.index) mismatches++; if (a.index >= 0) hits++; }
  assert.equal(mismatches, 0); assert.ok(hits > 20, `hits ${hits}`);
});
test('selection: only AVAILABLE seats, max, adjacency add, persistence', () => {
  const mem = new Map(); const storage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const sel = createSelectionStore(store, { max: 3, storageKey: 'k', storage });
  const free = []; for (let i = 0; i < store.count && free.length < 6; i++) if (store.status[i] === Status.AVAILABLE) free.push(i);
  const sold = store.status.indexOf(Status.SOLD); assert.equal(sel.toggle(sold).reason, 'unavailable');
  assert.equal(sel.toggle(free[0]).selected, true); assert.equal(sel.addMany(free.slice(1, 6)), 2); assert.equal(sel.size, 3); assert.equal(sel.toggle(free[5]).reason, 'limit');
  const again = createSelectionStore(store, { max: 3, storageKey: 'k', storage }); assert.equal(again.restore(), 3); assert.deepEqual(again.list(), sel.list());
  assert.equal(sel.total(), sel.list().reduce((t, i) => t + store.price[i], 0));
});
