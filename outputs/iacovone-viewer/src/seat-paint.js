import { BRANDING } from './branding.js';

/*
 Per-seat colour. A pure function of the seat (id, sector, tier, row, position) and the branding configuration, so the
 pattern is deterministic, testable, and has nothing to do with seat availability or selection.
 The TARANTO mosaic is made of real seats: every pixel of the artwork is decided seat by seat.
*/
const FONT = {                                            // 4 × 7 pixels: narrow enough for 3-seat strokes (≈ square pixels) inside the straight run of the stand
  T: ['1111', '0110', '0110', '0110', '0110', '0110', '0110'],
  A: ['0110', '1001', '1001', '1111', '1001', '1001', '1001'],
  R: ['1110', '1001', '1001', '1110', '1010', '1001', '1001'],
  N: ['1001', '1101', '1101', '1011', '1011', '1001', '1001'],
  O: ['0110', '1001', '1001', '1001', '1001', '1001', '0110'],
};
const GLYPH_COLS = 4, GLYPH_ROWS = 7;

function hash01(text, seed) {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** Position along the stand, increasing in the reading direction for a spectator on the opposite side. */
export const readingCoordinate = (sector, x, z) => sector === 'west' ? x : sector === 'east' ? -x : sector === 'north' ? z : -z;

/** Total width of the artwork in metres. */
export function mosaicWidth(mosaic = BRANDING.mosaic) {
  const letters = [...mosaic.text].length;
  return (letters * GLYPH_COLS + (letters - 1) * mosaic.gapCells) * mosaic.cellMetres;
}

/** True when the artwork has a letter pixel at (u metres along the stand, row). */
export function mosaicPixel(u, row, mosaic = BRANDING.mosaic) {
  const letters = [...mosaic.text], stride = GLYPH_COLS + mosaic.gapCells;
  const col = Math.floor((u + mosaicWidth(mosaic) / 2) / mosaic.cellMetres);
  const pixelRow = Math.floor((row - mosaic.rowStart) / mosaic.cellRows);
  if (col < 0 || pixelRow < 0 || pixelRow >= GLYPH_ROWS) return false;
  const index = Math.floor(col / stride), inner = col % stride;
  if (index >= letters.length || inner >= GLYPH_COLS) return false;
  const glyph = FONT[letters[index]];
  return glyph ? glyph[GLYPH_ROWS - 1 - pixelRow][inner] === '1' : false;
}

/** Rows and span of the artwork's red field (letters plus one outline seat on every side and the field around them). */
export const inMosaicField = (seat, mosaic = BRANDING.mosaic) =>
  mosaic.enabled && seat.sector === mosaic.sector && seat.tier === mosaic.tier
  && seat.row >= mosaic.rowStart - 1 && seat.row <= mosaic.rowStart + GLYPH_ROWS * mosaic.cellRows + 1
  && Math.abs(readingCoordinate(seat.sector, seat.x, seat.z)) <= mosaicWidth(mosaic) / 2 + 8;

/** Returns 'red' | 'blue' | 'white' for a seat. */
export function seatColorName(seat, branding = BRANDING) {
  const { seats: palette, mosaic } = branding;
  if (inMosaicField(seat, mosaic)) {
    const u = readingCoordinate(seat.sector, seat.x, seat.z);
    if (mosaicPixel(u, seat.row, mosaic)) return mosaic.letter;
    const rows = mosaic.outlineRows ?? 1;
    for (let dr = -rows; dr <= rows; dr++) for (let du = -1; du <= 1; du++) {
      if ((du || dr) && mosaicPixel(u + du * (mosaic.outlineMetres ?? 0.9), seat.row + dr, mosaic)) return mosaic.outline;
    }
    return hash01(seat.id, palette.seed + 31) < mosaic.fieldBlueRatio ? 'blue' : mosaic.field;
  }
  if (palette.pattern === 'speckle') return hash01(seat.id, palette.seed) < (palette.blueRatio[seat.tier] ?? 0.4) ? 'blue' : 'red';
  return seat.color;                                  // legacy: whole sector in one colour
}

export const seatColorHex = (seat, branding = BRANDING) => branding.seats[seatColorName(seat, branding)];
