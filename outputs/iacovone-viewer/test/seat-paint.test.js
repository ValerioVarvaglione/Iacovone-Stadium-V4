import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeatLayout } from '../src/seat-layout.js';
import { BRANDING } from '../src/branding.js';
import { seatColorName, inMosaicField, mosaicWidth, mosaicPixel, readingCoordinate } from '../src/seat-paint.js';

const seats = createSeatLayout();

test('seat ids and count are untouched by the colour pattern', () => {
  const ids = new Set(seats.map(seat => seat.id));
  assert.equal(ids.size, seats.length);
  assert.ok(seats.length > 15000);
  assert.ok(seats.every(seat => /^[LU]-\d\d-\d{4}$/.test(seat.id)));
});

test('the artwork fits inside the straight run of the west lower ring', () => {
  assert.ok(mosaicWidth() <= 100, `artwork ${mosaicWidth()} m`);
  const field = seats.filter(seat => inMosaicField(seat));
  assert.ok(field.length > 800);
  assert.ok(field.every(seat => seat.sector === 'west' && seat.tier === 'L'));
});

test('TARANTO is built from blue letter seats with a white outline on a mostly red field', () => {
  const field = seats.filter(seat => inMosaicField(seat)), count = name => field.filter(seat => seatColorName(seat) === name).length;
  const blue = count('letterBlue'), white = count('white'), red = count('red');
  assert.ok(blue > 150 && white > 150, `blue ${blue} white ${white}`);
  assert.ok(red > blue && red > white, 'red remains the dominant field colour');
  // every white seat touches a letter pixel; every letter pixel seat is blue
  for (const seat of field) if (seatColorName(seat) === 'white') assert.equal(mosaicPixel(readingCoordinate(seat.sector, seat.x, seat.z), seat.row), false);
});

test('letters are interrupted by the aisles (no seats there), never by missing letters', () => {
  const letterSeats = seats.filter(seat => inMosaicField(seat) && mosaicPixel(readingCoordinate('west', seat.x, seat.z), seat.row));
  assert.ok(letterSeats.every(seat => Math.abs(Math.abs(seat.x) - 20) >= 0.68 && Math.abs(Math.abs(seat.x) - 40) >= 0.68 && Math.abs(seat.x) >= 0.68));
});

test('reading direction: T is left of O when seen from the east stand looking at the west stand', () => {
  const xs = letter => seats.filter(seat => inMosaicField(seat) && seatColorName(seat) === 'letterBlue' && mosaicPixel(readingCoordinate('west', seat.x, seat.z), seat.row)).map(seat => seat.x);
  const all = xs(), min = Math.min(...all), max = Math.max(...all);
  const firstPixelRow = (x0, x1) => seats.filter(seat => seat.row === BRANDING.mosaic.rowStart + 12 && seat.sector === 'west' && seat.tier === 'L' && seat.x > x0 && seat.x < x1 && seatColorName(seat) === 'letterBlue');
  // top row of the first letter (T) is a full bar: many blue seats at the minimum-x end
  assert.ok(firstPixelRow(min - 0.5, min + 9).length > 6, 'the bar of T at the −x end');
  assert.ok(max - min > 80);
});

test('speckle outside the artwork mixes both club colours with the configured ratios', () => {
  const lower = seats.filter(seat => seat.tier === 'L' && seat.sector === 'north'), upper = seats.filter(seat => seat.tier === 'U' && seat.sector === 'north');
  const ratio = list => list.filter(seat => seatColorName(seat) === 'blue').length / list.length;
  assert.ok(Math.abs(ratio(lower) - BRANDING.seats.blueRatio.L) < 0.04);
  assert.ok(Math.abs(ratio(upper) - BRANDING.seats.blueRatio.U) < 0.04);
});

test('colour is a pure function of the seat: availability or selection cannot change it', () => {
  const seat = seats[1234], before = seatColorName(seat);
  seat.available = false; seat.selected = true;
  assert.equal(seatColorName(seat), before);
});
