import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildSeatLOD0, buildSeatLOD1, buildSeatLOD2, seatTriangles, SEAT } from '../src/seat-geometry.js';
import { buildTier, buildRails } from '../src/terraces.js';
import { TIERS, createSeatLayout, treadY, representativeSeat } from '../src/seat-layout.js';

test('sedile: tre livelli di dettaglio con triangoli decrescenti e attributi condivisi', () => {
  const levels = [buildSeatLOD0(), buildSeatLOD1(), buildSeatLOD2()];
  const tri = levels.map(seatTriangles);
  assert.ok(tri[0] > tri[1] && tri[1] >= tri[2], `triangoli ${tri}`);
  assert.ok(tri[2] <= 24 && tri[2] === 4 && tri[1] <= 40, 'LOD lontani economici (istanziati su ~15.500 posti)');
  for (const geometry of levels) for (const name of ['position', 'normal', 'aMetal', 'aAO']) assert.ok(geometry.attributes[name], `${name} presente in ogni livello`);
});

test('sedile LOD0: normali unitarie, acciaio e AO presenti, ingombro ergonomico', () => {
  const geometry = buildSeatLOD0(), normal = geometry.attributes.normal, metal = geometry.attributes.aMetal, ao = geometry.attributes.aAO;
  let bad = 0, steel = 0, tucked = 0;
  for (let i = 0; i < normal.count; i++) {
    const l = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)); if (Math.abs(l - 1) > 1e-3) bad++;
    if (metal.getX(i) > 0.5) steel++; if (ao.getX(i) < 0.95) tucked++;
  }
  assert.equal(bad, 0, 'tutte le normali unitarie');
  assert.ok(steel > 0 && steel < normal.count, 'parti in acciaio distinte dal guscio');
  assert.ok(tucked > 0, 'AO cotto nei vertici');
  geometry.computeBoundingBox(); const box = geometry.boundingBox;
  assert.ok(Math.abs(box.min.y) < 0.03, 'poggia sul gradino (y≈0)');
  assert.ok(box.max.y > SEAT.panTop + 0.35 && box.max.y < 1.0, `altezza schienale ${box.max.y.toFixed(2)} m`);
  assert.ok(box.max.x - box.min.x < 0.56, 'largo ≈ 0,5 m');
});

test('sedile: la seduta è a ~0,44 m dal gradino, sotto gli occhi seduti (1,18 m)', () => {
  assert.ok(SEAT.panTop > 0.4 && SEAT.panTop < 0.48);
  assert.ok(1.18 - SEAT.panTop > 0.6, 'altezza occhi sopra la seduta plausibile');
});

test('gradinate: ogni anello ha pedate orizzontali e alzate verticali, indici validi', () => {
  for (const tier of TIERS) {
    const geometry = buildTier(tier), position = geometry.attributes.position, normal = geometry.attributes.normal;
    assert.ok(geometry.index.count % 3 === 0);
    let up = 0, vertical = 0, down = 0;
    for (let i = 0; i < normal.count; i++) { const ny = normal.getY(i); if (ny > 0.99) up++; else if (Math.abs(ny) < 0.01) vertical++; else if (ny < -0.5) down++; }
    assert.ok(up > 0 && vertical > 0, `pedate (${up}) e alzate (${vertical})`);
    assert.equal(down, 0, 'nessuna faccia rivolta verso il basso (winding coerente)');
    geometry.computeBoundingBox();
    assert.ok(Math.abs(geometry.boundingBox.min.y - treadY(tier, 0)) < 1e-6, 'prima pedata a treadY(0)');
    assert.ok(geometry.boundingBox.max.y >= treadY(tier, tier.rows - 1), 'ultima alzata oltre l\'ultima pedata');
    assert.ok(Number.isFinite(position.getX(0)));
  }
});

test('gradinate: i posti poggiano sulle pedate (floorY = treadY) e i passaggi hanno corrimano', () => {
  const seats = createSeatLayout();
  for (const seat of seats.filter((_, i) => i % 500 === 0)) {
    const tier = TIERS.find(t => t.code === seat.tier);
    assert.equal(seat.floorY, treadY(tier, seat.row));
  }
  const rails = buildRails(); assert.ok(rails.attributes.position.count > 0);
});

test('posto rappresentativo: lontano dal tunnel centrale e dal corrimano del passaggio', () => {
  const seats = createSeatLayout();
  for (const sector of ['west', 'east', 'north', 'south']) {
    const seat = representativeSeat(seats, sector);
    assert.ok(seat && seat.tier === 'L' && seat.row === 9 && seat.sector === sector);
    const lateral = (sector === 'west' || sector === 'east') ? Math.abs(seat.x) : Math.abs(seat.z);
    assert.ok(lateral > 5, `${sector}: ${lateral.toFixed(1)} m dall'asse`);
  }
});
