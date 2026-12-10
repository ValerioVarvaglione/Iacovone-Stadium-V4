// Selection contours (V10 · UX): the outline drawn over the 3D model for a sector, a ring or an area must FOLLOW THE REAL SEAT ROWS.
// Regression: V9 drew the convex hull of the seats thinned to 24 points; on the Curva Nord lower ring the thinning dropped the inner-row vertices
// of one corner, so one edge became a ~100 m chord crossing the rows diagonally (docs/v10/V10_SELECTION_FIX.md).
// Everything here is measured in world metres on the same seat layout the 3D model uses; nothing is rendered.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeatLayout } from '../src/seat-layout.js';
import { createSeatIndex, SECTOR_IDS } from '../src/seat-map-model.js';
import { sectorFootprints, convexHull, rowContour, orderRow, CONTOUR_MAX_POINTS } from '../src/sector-geometry.js';
import { planAreas, areaFootprint } from '../src/areas.js';

const seats = createSeatLayout(), index = createSeatIndex(seats), footprints = sectorFootprints(seats);
const TIERS = ['L', 'U'];

/* Tolerances (metres / degrees), each tied to a physical size of the layout: seats are 0.9 m apart, aisles are 1.36 m wide (|offset| < 0.68). */
const T = {
  BOUNDARY: 1.5,        // every point of the outline lies within this of a seat of the group: half an aisle gap (~1.15 m: 1.36 m aisle + 0.9 m seat pitch, halved) + 0.25 m simplification. Measured max 1.37
  SEAT_OUT: 1.0,        // every seat of the group is inside the outline or at most this far outside: end chains are straightened within 0.9 m (one seat). Measured max 0.86
  FOREIGN_DEPTH: 0.45,  // a seat of a neighbour (other sector / other area) may not be more than half a seat (0.45 m) inside the outline. Measured max: never inside (-0.04 m)
  ROW_ANGLE: 16,        // a "row edge" deviates from the local row direction by at most this: chord of an r=12 m corner arc simplified at 0.25 m is ~12°
  STEP: 0.2,            // sampling step along the outline
};

const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
function segDist(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz, t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)) : 0;
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t);
}
const edges = poly => poly.map((p, i) => [p, poly[(i + 1) % poly.length]]);
function inside(poly, [x, z]) {
  let c = false;
  for (const [[ax, az], [bx, bz]] of edges(poly)) if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c;
  return c;
}
const boundaryDistance = (poly, p) => Math.min(...edges(poly).map(([a, b]) => segDist(p, a, b)));
/** Signed depth: positive inside, negative outside. */
const depth = (poly, p) => (inside(poly, p) ? 1 : -1) * boundaryDistance(poly, p);
const xz = seat => [seat.x, seat.z];

/** Local direction of the row at a seat (unit vector), from its neighbours in the same row of the same sector. */
function rowDirection(seat) {
  const lane = index.laneOf(seat), i = index.position.get(seat.id);
  const a = lane[Math.max(0, i - 1)], b = lane[Math.min(lane.length - 1, i + 1)];
  const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
  return [dx / l, dz / l];
}
const nearestSeat = (group, p) => group.reduce((best, s) => { const d = dist(xz(s), p); return d < best.d ? { s, d } : best; }, { s: null, d: Infinity }).s;

/** Everything measured for one outline against the seats it is meant to enclose. */
function measure(poly, group, foreign) {
  let maxBoundary = 0, maxAngle = 0, worstEdge = null, lateralOk = true;
  const ends = new Set();
  const byRow = new Map();
  for (const s of group) { const k = `${s.tier}|${s.row}`; (byRow.get(k) ?? byRow.set(k, []).get(k)).push(s); }
  for (const rowSeats of byRow.values()) { const o = orderRow(rowSeats); ends.add(o[0].id); ends.add(o.at(-1).id); }
  const seatAt = new Map(group.map(s => [`${s.x}|${s.z}`, s]));
  for (const [a, b] of edges(poly)) {
    const len = dist(a, b);
    const n = Math.max(1, Math.ceil(len / T.STEP));
    for (let k = 0; k <= n; k++) {
      const p = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n];
      const d = dist(xz(nearestSeat(group, p)), p);
      if (d > maxBoundary) maxBoundary = d;
    }
    if (len < 2) continue;
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], near = nearestSeat(group, mid), dir = rowDirection(near);
    const ex = (b[0] - a[0]) / len, ez = (b[1] - a[1]) / len;
    const angle = Math.acos(Math.min(1, Math.abs(ex * dir[0] + ez * dir[1]))) * 180 / Math.PI;
    const endpointsAreRowEnds = [a, b].every(p => { const s = seatAt.get(`${p[0]}|${p[1]}`); return s && ends.has(s.id); });
    if (angle > T.ROW_ANGLE && !endpointsAreRowEnds) { lateralOk = false; if (angle > maxAngle) { maxAngle = angle; worstEdge = [a, b]; } }
    else if (angle <= T.ROW_ANGLE && angle > maxAngle && !endpointsAreRowEnds) maxAngle = angle;
  }
  let maxSeatOut = 0; for (const s of group) maxSeatOut = Math.max(maxSeatOut, -depth(poly, xz(s)));
  let deepestForeign = -Infinity; for (const s of foreign) deepestForeign = Math.max(deepestForeign, depth(poly, xz(s)));
  return { maxBoundary, maxAngle, worstEdge, lateralOk, maxSeatOut, deepestForeign, points: poly.length };
}
const assertContour = (label, m) => {
  assert.ok(m.maxBoundary <= T.BOUNDARY, `${label}: il contorno si allontana ${m.maxBoundary.toFixed(1)} m dal posto più vicino (max ${T.BOUNDARY})`);
  assert.ok(m.lateralOk, `${label}: un lato taglia le file in diagonale (${m.maxAngle.toFixed(0)}° rispetto alla fila) senza unire posti terminali di fila`);
  assert.ok(m.maxSeatOut <= T.SEAT_OUT, `${label}: un posto del gruppo resta ${m.maxSeatOut.toFixed(1)} m fuori dal contorno (max ${T.SEAT_OUT})`);
  assert.ok(m.deepestForeign <= T.FOREIGN_DEPTH, `${label}: un posto estraneo entra di ${m.deepestForeign.toFixed(1)} m nel contorno (max ${T.FOREIGN_DEPTH})`);
  assert.ok(m.points >= 3 && m.points <= CONTOUR_MAX_POINTS, `${label}: ${m.points} punti`);
};

/** The V9 algorithm, kept here only to prove the measure catches it: convex hull thinned to 24 points. */
function legacyOutline(group) {
  let hull = convexHull(group.map(xz));
  if (hull.length > 24) { const step = hull.length / 24; hull = Array.from({ length: 24 }, (_, i) => hull[Math.floor(i * step)]); }
  return hull;
}

const groupsOf = (sector, tier) => {
  const mine = seats.filter(s => s.sector === sector && (tier === 'all' || s.tier === tier));
  const foreign = seats.filter(s => s.sector !== sector && (tier === 'all' || s.tier === tier));
  return { mine, foreign };
};

test('settori e anelli: il contorno segue le file in tutti i 4 settori × {tutti, inferiore, superiore}', () => {
  for (const sector of SECTOR_IDS) for (const tier of ['all', ...TIERS]) {
    const { mine, foreign } = groupsOf(sector, tier), fp = footprints[sector][tier];
    assertContour(`${sector}/${tier}`, measure(fp.points, mine, foreign));
  }
});

test('aree: il contorno di ogni area di ogni anello segue le file e non entra nelle aree vicine', () => {
  let checked = 0;
  for (const sector of SECTOR_IDS) for (const tier of TIERS) {
    const plan = planAreas(seats, sector, tier);
    for (const area of plan.areas) {
      const ids = new Set(area.seatIds), mine = area.seatIds.map(id => index.byId.get(id));
      const foreign = seats.filter(s => s.sector === sector && s.tier === tier && !ids.has(s.id));
      assertContour(area.id, measure(areaFootprint(area, index).points, mine, foreign)); checked++;
    }
  }
  assert.ok(checked >= 24, `${checked} aree controllate`);
});

test('regressione V9: l’anello inferiore della Curva Nord non è più attraversato da una corda diagonale', () => {
  const { mine, foreign } = groupsOf('north', 'L');
  const before = measure(legacyOutline(mine), mine, foreign), after = measure(footprints.north.L.points, mine, foreign);
  // la misura deve vedere il difetto V9 (corda di decine di metri) e non vederlo nel contorno nuovo
  // (misurato: V9 lascia fuori dal contorno posti della fila 1 fino a 14,2 m; ora al massimo 0,1 m)
  assert.ok(before.maxSeatOut > 10, `V9: posti fuori dal contorno fino a ${before.maxSeatOut.toFixed(1)} m`);
  assert.ok(after.maxSeatOut <= T.SEAT_OUT && after.maxBoundary <= T.BOUNDARY && after.lateralOk, `ora: ${JSON.stringify(after)}`);
  // il lato interno del contorno nuovo corre lungo la fila 1: tutti i suoi vertici interni stanno entro 0.3 m dalla poligonale dei posti di fila 1
  const row0 = orderRow(mine.filter(s => s.row === 0)).map(xz);
  const onRow0 = footprints.north.L.points.filter(p => row0.some(q => dist(p, q) < 1e-9));
  assert.ok(onRow0.length >= 4, `${onRow0.length} vertici sulla fila 1`);
});

test('la misura è sensibile: il vecchio contorno V9 fallisce in almeno un anello, il nuovo in nessuno', () => {
  let oldFails = 0, newFails = 0;
  for (const sector of SECTOR_IDS) for (const tier of ['all', ...TIERS]) {
    const { mine, foreign } = groupsOf(sector, tier);
    const bad = m => m.maxBoundary > T.BOUNDARY || !m.lateralOk || m.maxSeatOut > T.SEAT_OUT || m.deepestForeign > T.FOREIGN_DEPTH;
    if (bad(measure(legacyOutline(mine), mine, foreign))) oldFails++;
    if (bad(measure(footprints[sector][tier].points, mine, foreign))) newFails++;
  }
  assert.ok(oldFails >= 1, 'il contorno V9 doveva fallire almeno una volta');
  assert.equal(newFails, 0);
});

test('ogni vertice è un posto reale del gruppo e il contorno non cambia posti, id o posizioni', () => {
  const snapshot = seats.map(s => `${s.id}:${s.x}:${s.z}`).join('|');
  for (const sector of SECTOR_IDS) for (const tier of ['all', ...TIERS]) {
    const set = new Set(groupsOf(sector, tier).mine.map(s => `${s.x}|${s.z}`));
    for (const p of footprints[sector][tier].points) assert.ok(set.has(`${p[0]}|${p[1]}`), `${sector}/${tier}: vertice che non è un posto`);
  }
  assert.equal(seats.map(s => `${s.id}:${s.x}:${s.z}`).join('|'), snapshot);
  assert.equal(new Set(seats.map(s => s.id)).size, seats.length);
});

test('orderRow: la Curva Nord attraversa il punto d’inizio dell’anello e viene rimessa in ordine lungo la fila', () => {
  const row = seats.filter(s => s.sector === 'north' && s.tier === 'L' && s.row === 0);
  assert.ok(row.some(s => s.index === 0), 'la fila 1 della Curva Nord contiene l’indice 0 (settore a cavallo dell’inizio)');
  const o = orderRow(row);
  for (let i = 1; i < o.length; i++) assert.ok(dist(xz(o[i - 1]), xz(o[i])) < 3.2, 'posti consecutivi vicini (al massimo un corridoio)');
  assert.deepEqual(rowContour([]), []);
});

// Tabella delle misure (solo a richiesta): CONTOUR_REPORT=1 node --test test/selection-contours.test.js
test('rapporto misure', { skip: !process.env.CONTOUR_REPORT }, () => {
  const f = m => `bordo≤${m.maxBoundary.toFixed(2)} posti-fuori≤${Math.max(0, m.maxSeatOut).toFixed(2)} estranei-dentro≤${m.deepestForeign.toFixed(2)} angolo-lato-non-fila=${m.lateralOk ? 'ok' : `${m.maxAngle.toFixed(0)}°`} punti=${m.points}`;
  for (const sector of SECTOR_IDS) for (const tier of ['all', ...TIERS]) {
    const { mine, foreign } = groupsOf(sector, tier);
    process.stderr.write(`${sector}/${tier}\n  V9   ${f(measure(legacyOutline(mine), mine, foreign))}\n  nuovo ${f(measure(footprints[sector][tier].points, mine, foreign))}\n`);
  }
  let worst = { b: 0, o: 0, d: -9, pts: 0 };
  for (const sector of SECTOR_IDS) for (const tier of TIERS) for (const area of planAreas(seats, sector, tier).areas) {
    const ids = new Set(area.seatIds), m = measure(areaFootprint(area, index).points, area.seatIds.map(id => index.byId.get(id)), seats.filter(s => s.sector === sector && s.tier === tier && !ids.has(s.id)));
    worst = { b: Math.max(worst.b, m.maxBoundary), o: Math.max(worst.o, m.maxSeatOut), d: Math.max(worst.d, m.deepestForeign), pts: Math.max(worst.pts, m.points), ok: (worst.ok ?? true) && m.lateralOk };
  }
  process.stderr.write(`aree (peggiore) ${JSON.stringify(worst)}\n`);
});
