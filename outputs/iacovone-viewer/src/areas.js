// Indicative AREAS: the step between ring and seats (sector → ring → AREA → seats).
// An area is a contiguous lateral slice of one ring, derived ONLY from the seat layout (the same ids and positions the 3D model uses).
// Areas are NOT official blocks and carry NO official names: they are numbered from the spectator's left, looking at the pitch.
// Pure module: no DOM, no WebGL, no availability (free counts are asked from the provider by the caller).
import { buildSectorMap, SECTOR_LABEL, TIER_LABEL } from './seat-map-model.js';
import { convexHull } from './sector-geometry.js';

export const MIN_AREAS = 3, MAX_AREAS = 6, SEATS_PER_AREA_TARGET = 350;
export const AREA_NOTE = 'Le aree sono suddivisioni indicative del settore, ricavate dalla disposizione dei posti: non sono blocchi ufficiali.';
export const AREA_ORIENTATION = 'Numerate da sinistra a destra, guardando il campo.';

/** 3 to 6 areas: about one per SEATS_PER_AREA_TARGET seats, never fewer than 3 nor more than 6. */
export const areaCountFor = total => Math.max(MIN_AREAS, Math.min(MAX_AREAS, Math.ceil(total / SEATS_PER_AREA_TARGET)));

/** Position word from the slice centre along the row (0 = left edge, 1 = right edge). Neutral: no stand-specific vocabulary. */
export function positionWord(fraction) {
  if (fraction < 0.2) return 'sinistra';
  if (fraction < 0.4) return 'centro-sinistra';
  if (fraction < 0.6) return 'centro';
  if (fraction < 0.8) return 'centro-destra';
  return 'destra';
}

const cache = new Map();

/**
 * Splits one ring into contiguous lateral areas holding (almost) the same number of seats.
 * Returns { sector, tier, total, areas: [{ id, index, number, name, position, label, seatIds, count, rows: [first,last] }] }.
 * Seat ids never repeat between areas and every seat of the ring belongs to exactly one area.
 */
export function planAreas(seats, sector, tier) {
  const key = `${sector}|${tier}`;
  const hit = cache.get(key);
  if (hit && hit.source === seats) return hit.plan;
  const cells = buildSectorMap(seats, sector, tier).cells.slice().sort((a, b) => a.x - b.x || a.seat.row - b.seat.row);
  const total = cells.length, n = areaCountFor(total);
  const areas = Array.from({ length: n }, (_, index) => ({ index, number: index + 1, cells: [] }));
  cells.forEach((cell, i) => areas[Math.min(n - 1, Math.floor(i * n / total))].cells.push(cell));
  const plan = {
    sector, tier, total, count: n,
    areas: areas.map(area => {
      const xs = area.cells.map(c => c.x), rows = area.cells.map(c => c.seat.row);
      const centre = n === 1 ? 0.5 : (area.index + 0.5) / n, position = positionWord(centre);
      return {
        id: `${sector}-${tier}-a${area.number}`, index: area.index, number: area.number, sector, tier,
        name: `Area ${area.number}`, position, label: `Area ${area.number} · ${position}`,
        seatIds: area.cells.map(c => c.id), count: area.cells.length,
        xRange: [Math.min(...xs), Math.max(...xs)], rows: [Math.min(...rows) + 1, Math.max(...rows) + 1],
      };
    }),
  };
  cache.set(key, { source: seats, plan });
  return plan;
}

/** The area of a ring that holds a seat (null when the seat is not in that ring). */
export function areaOfSeat(plan, seatId) { return plan.areas.find(area => area.seatIds.includes(seatId)) ?? null; }

/** Area of `plan` that sits where area `index` of `of` areas sat (same relative place along the row): used when the ring changes. */
export function matchingArea(plan, index, of) {
  const n = plan.areas.length;
  return plan.areas[Math.min(n - 1, Math.max(0, Math.floor((index + 0.5) / Math.max(1, of) * n)))];
}

/** { free, total, selected } for an area; `provider.statusOf` and `selection.has` are asked per seat, nothing is cached. */
export function areaStats(area, { provider, selection, availableStatus }) {
  let free = 0, selected = 0;
  for (const id of area.seatIds) { if (provider.statusOf(id) === availableStatus) free++; if (selection?.has(id)) selected++; }
  return { free, total: area.count, selected };
}

/** Convex outline (world x/z) of an area, for the highlight over the 3D model. ≤ 24 points. */
export function areaFootprint(area, index) {
  if (area.footprint) return area.footprint;
  const seats = area.seatIds.map(id => index.byId.get(id));
  let hull = convexHull(seats.map(seat => [seat.x, seat.z]));
  if (hull.length > 24) { const step = hull.length / 24; hull = Array.from({ length: 24 }, (_, i) => hull[Math.floor(i * step)]); }
  area.footprint = { points: hull, y: seats.reduce((s, seat) => s + seat.y, 0) / seats.length };
  return area.footprint;
}

/** Spoken description for assistive technology. */
export const areaAria = (area, free) => `${area.label}, ${SECTOR_LABEL[area.sector]}, ${TIER_LABEL[area.tier].toLowerCase()}: ${free.toLocaleString('it-IT')} posti liberi su ${area.count.toLocaleString('it-IT')}, file ${area.rows[0]}–${area.rows[1]}`;
