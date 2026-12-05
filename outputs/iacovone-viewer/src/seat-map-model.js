// Geometry-side helpers for the seat map. Nothing here knows about availability:
// ids, rows and positions come untouched from seat-layout.js (the same ids the 3D model uses).
import { TIERS } from './seat-layout.js';

export const SECTOR_IDS = ['west', 'east', 'north', 'south'];
export const SECTOR_LABEL = { west: 'Tribuna Ovest', east: 'Tribuna Est', north: 'Curva Nord', south: 'Curva Sud' };
export const TIER_LABEL = { L: 'Anello inferiore', U: 'Anello superiore' };
export const tierRows = code => TIERS.find(tier => tier.code === code).rows;

// Screen-right vector (x, z) for a spectator facing the pitch from each stand.
const RIGHT = { west: [-1, 0], east: [1, 0], north: [0, -1], south: [0, 1] };

export const CELL = { pitch: 10, w: 7.6, h: 10.4, rowGap: 15 };   // map units: 10 per metre along the row

/** Human label built only from the id fields: "Fila 10 · Posto 324". */
export const seatLabel = seat => `Fila ${seat.row + 1} · Posto ${seat.index}`;

export function createSeatIndex(seats) {
  const byId = new Map(seats.map(seat => [seat.id, seat]));
  const lanes = new Map();
  for (const seat of seats) {
    const key = `${seat.sector}|${seat.tier}|${seat.row}`;
    if (!lanes.has(key)) lanes.set(key, []);
    lanes.get(key).push(seat);
  }
  for (const lane of lanes.values()) lane.sort((a, b) => a.index - b.index);
  const position = new Map();
  for (const lane of lanes.values()) lane.forEach((seat, i) => position.set(seat.id, i));
  const laneOf = seat => lanes.get(`${seat.sector}|${seat.tier}|${seat.row}`);
  // Seats next to each other in the same row, with no aisle between them.
  const adjacent = (a, b) => Boolean(a && b) && a.sector === b.sector && a.tier === b.tier && a.row === b.row
    && Math.hypot(a.x - b.x, a.z - b.z) < 1.5;
  function neighbour(seat, delta) {
    const lane = laneOf(seat), next = lane?.[(position.get(seat.id) ?? 0) + delta];
    return adjacent(seat, next) ? next : null;
  }
  return { byId, lanes, laneOf, adjacent, neighbour, position, seats };
}

/** Unfolds one tier of one sector into flat map cells (pitch at the top, row 1 first). */
export function buildSectorMap(seats, sector, tier, only = null) {
  const [rx, rz] = RIGHT[sector];
  const cells = [], rowsSeen = new Map();
  let minX = Infinity, maxX = -Infinity;
  for (const seat of seats) {
    if (seat.sector !== sector || seat.tier !== tier || (only && !only.has(seat.id))) continue;
    const x = (seat.x * rx + seat.z * rz) * CELL.pitch, y = seat.row * CELL.rowGap;
    cells.push({ id: seat.id, x, y, seat });
    rowsSeen.set(seat.row, y);
    if (x < minX) minX = x; if (x > maxX) maxX = x;
  }
  const pad = 26;
  return {
    sector, tier, cells,
    rows: [...rowsSeen].sort((a, b) => a[0] - b[0]).map(([row, y]) => ({ row, label: String(row + 1), y })),
    bounds: { x: minX - pad - 24, y: -pad, w: maxX - minX + pad * 2 + 24, h: (tierRows(tier) - 1) * CELL.rowGap + pad * 2 + CELL.h },
  };
}
