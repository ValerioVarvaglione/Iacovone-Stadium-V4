import test from 'node:test';
import assert from 'node:assert/strict';
import { GEO, loadDoc, registerContext, enuPoint, ring, byId, enuCentroid, findNode, centroidXYZ, compassOf } from '../scripts/geo-fit.mjs';
import { createSeatLayout } from '../src/seat-layout.js';
import { BRANDING } from '../src/branding.js';
import { seatColorName, inMosaicField, readingCoordinate, mosaicPixel } from '../src/seat-paint.js';
import { SECTOR_LABEL } from '../src/seat-map-model.js';
import { SECTOR_EVIDENCE } from '../src/sector-evidence.js';

/*
 V6 orientation audit — "CRITICAL FIX: real stadium orientation & official sector mapping".
 The compass frame of the model is proven WITHOUT using the old stadium: the streets named by the official sources (Taranto 2026 closing-ceremony access page and
 mobility map) are located in OSM, registered on the model with a pure rotation (no reflection), and must fall on the side the sources state.
 Official map (Taranto 2026 / Antenna Sud, 02.09.2026, north up): Curva Nord at the top, Curva Sud at the bottom, Tribuna Ovest on the left (via Ancona side),
 Tribuna Est on the right (Tangenziale Sud and Campo B side); Check Point Nord on via Maestri del Lavoro, Check Point Sud on via Lago Maggiore.
*/
const doc = await loadDoc(), { fit, pairs, toModel } = await registerContext(doc);
const pitch = toModel(enuCentroid(byId.get('298330262')));
const rel = m => ({ x: m.x - pitch.x, z: m.z - pitch.z });
const nearestVertex = name => {
  let best = null;
  for (const f of GEO.features) if (f.properties.name === name && f.properties.highway) for (const p of ring(f)) { const m = rel(toModel(enuPoint(p))), d = Math.hypot(m.x, m.z); if (!best || d < best.d) best = { ...m, d }; }
  return best;
};

test('registro del contesto: rotazione pura, scarto contenuto (nessun mondo speculare)', () => {
  assert.ok(pairs.length >= 60);
  assert.ok(fit.rms < 12, `RMS ${fit.rms.toFixed(1)} m`);
});

test('tre indicatori geografici indipendenti dal vecchio stadio concordano sul lato di ogni settore', () => {
  // official map + access page: street -> side of the stadium
  const expected = { 'Via Maestri del Lavoro d\'Italia': 'north', 'Via Lago Maggiore': 'south', 'Via Ancona': 'west', 'Via Lago Alimini Grande': 'east' };
  const found = {};
  for (const [name, side] of Object.entries(expected)) { const v = nearestVertex(name); found[name] = `${compassOf(v)} (x ${v.x.toFixed(0)}, z ${v.z.toFixed(0)})`; assert.equal(compassOf(v), side, `${name}: ${found[name]}`); }
  const campoB = rel(toModel(enuCentroid(byId.get('85729793'))));
  assert.equal(compassOf(campoB), 'east', `Campo B x ${campoB.x.toFixed(0)} z ${campoB.z.toFixed(0)}`);
});

test('le etichette dei settori coincidono con i lati: Curva Nord +x, Curva Sud -x, Tribuna Est +z, Tribuna Ovest -z', () => {
  assert.deepEqual([SECTOR_LABEL.north, SECTOR_LABEL.south, SECTOR_LABEL.east, SECTOR_LABEL.west], ['Curva Nord', 'Curva Sud', 'Tribuna Est', 'Tribuna Ovest']);
});

test('il mosaico TARANTO è nella Gradinata = Tribuna Est (+z), anello inferiore, e si legge dalla Tribuna Ovest', () => {
  const seats = createSeatLayout(), field = seats.filter(seat => inMosaicField(seat));
  assert.equal(BRANDING.mosaic.sector, 'east');
  assert.equal(BRANDING.mosaic.tier, 'L');
  assert.ok(field.length > 800 && field.every(seat => seat.sector === 'east' && seat.tier === 'L' && seat.z > 0));
  // spectator in the west stand looks towards +z, his right is -x: reading coordinate grows towards -x
  assert.equal(readingCoordinate('east', 10, 0), -10);
  const letterSeats = field.filter(seat => seatColorName(seat) === 'letterBlue' && mosaicPixel(readingCoordinate(seat.sector, seat.x, seat.z), seat.row));
  assert.ok(letterSeats.length > 150);
  // ids are untouched: the mosaic only changes which seats are painted
  assert.ok(seats.every(seat => /^[LU]-\d\d-\d{4}$/.test(seat.id)) && new Set(seats.map(s => s.id)).size === seats.length);
});

test('la scritta IACOVONE STADIUM è sul lato della Tribuna Ovest (-z), opposto a Campo B', () => {
  const sign = centroidXYZ(findNode(doc, 'SIGN_IACOVONE_STADIUM')), campoB = centroidXYZ(findNode(doc, 'URB_campoB_turf'));
  assert.deepEqual(BRANDING.sign.sides, ['west']);
  assert.ok(sign[2] < -60, `scritta a z=${sign[2].toFixed(1)}`);
  assert.ok(campoB[2] > 90, `Campo B a z=${campoB[2].toFixed(1)}`);
  assert.ok(Math.sign(sign[2]) !== Math.sign(campoB[2]), 'scritta e Campo B stanno su lati opposti');
  assert.ok(Math.abs(sign[0]) < 15, 'scritta centrata sull\'asse della tribuna');
});

test('Gradinata = Tribuna Est: l\'alias è documentato, il settore ospiti è in Curva Sud e il suo perimetro resta non verificato', () => {
  const text = JSON.stringify(SECTOR_EVIDENCE);
  assert.ok(/Gradinata/.test(text) && /Tribuna Est/.test(text));
  const guest = SECTOR_EVIDENCE.filter(entry => /guest/i.test(entry.item));
  assert.ok(guest.some(entry => entry.status === 'VERIFIED' && /Curva Sud/.test(entry.item)));
  assert.ok(guest.some(entry => entry.status === 'UNKNOWN' && /erimeter/.test(entry.item)));
});
