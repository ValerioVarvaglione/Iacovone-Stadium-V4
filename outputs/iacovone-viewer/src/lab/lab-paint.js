// Seat colours for the corrected layout: red / blue mix on every side, TARANTO in the lower east tier with the width measured on photo B16 (x from +38.5 to −42.3 m). Uses the product's own mosaic drawing.
import { EXACT as Math } from '../exact.js';
import { seatColorHex, mosaicWidth } from '../seat-paint.js';
const W = 80.8, C = -1.9, hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
export function realSeatColor(s) {
  if (s.vip) return s.row < 4 ? 0xa3182c : 0x23262d;
  if (s.sector === 'east' && s.side === 'E' && s.tier === 'L' && Math.abs(s.x - C) < W / 2 + 3) return seatColorHex({ ...s, x: (s.x - C) * mosaicWidth() / W });
  const h = hash(Math.round(s.x * 2), Math.round(s.z * 2) + s.row * 7), patch = 0.5 + 0.35 * Math.sin(s.x * 0.21 + s.z * 0.17) * Math.sin(s.z * 0.13 - s.x * 0.05 + s.row * 0.3);
  return h < (s.tier === 'U' ? 0.72 : patch) ? 0xa81c30 : 0x1c2f6e;
}
