// Footprints of the four stands, derived only from the seat layout (the same ids/positions the 3D model uses). Pure: no DOM, no WebGL.
// Used for the highlight drawn over the 3D model and for the flat sector plan shown when the 3D scene is off.
// Orientation (verified, do not change): north = +x, east = +z, "Gradinata" = Tribuna Est.
export const SECTOR_NAMES = { west: 'Tribuna Ovest', east: 'Tribuna Est', north: 'Curva Nord', south: 'Curva Sud' };

/** Andrew's monotone chain; points are [x, z]. */
export function convexHull(points) {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [], upper = [];
  for (const p of pts) { while (lower.length >= 2 && cross(lower.at(-2), lower.at(-1), p) <= 0) lower.pop(); lower.push(p); }
  for (const p of [...pts].reverse()) { while (upper.length >= 2 && cross(upper.at(-2), upper.at(-1), p) <= 0) upper.pop(); upper.push(p); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

/** Perpendicular distance from point p to the segment a-b. */
function distToSegment(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len2 = dx * dx + dz * dz;
  const t = len2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / len2)) : 0;
  return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dz * t));
}
/** Ramer–Douglas–Peucker on an open polyline: keeps the vertices needed to stay within `tol` metres of the original. */
function simplifyOpen(pts, tol) {
  if (pts.length < 3) return pts;
  let worst = 0, at = -1;
  for (let i = 1; i < pts.length - 1; i++) { const d = distToSegment(pts[i], pts[0], pts.at(-1)); if (d > worst) { worst = d; at = i; } }
  if (worst <= tol) return [pts[0], pts.at(-1)];
  return [...simplifyOpen(pts.slice(0, at + 1), tol).slice(0, -1), ...simplifyOpen(pts.slice(at), tol)];
}
/** Metres. The outline may drift from the polyline through the real seat centres by at most this much (a seat is 0.9 m wide). */
export const CONTOUR_TOLERANCE = 0.25;
/** The row ends of a stand never line up exactly (seats are discrete, 0.9 m apart): a chain of end seats is straightened within one seat width. */
export const CONTOUR_END_TOLERANCE = 0.9;
export const CONTOUR_MAX_POINTS = 64;

/**
 * Seats of ONE row in the order they stand along the row. Indices run around the whole row contour and a stand that straddles the
 * start of that run (the north end does) is split in two: the single gap in the indices marks where the stand really begins.
 */
export function orderRow(rowSeats) {
  const sorted = [...rowSeats].sort((a, b) => a.index - b.index);
  const cut = sorted.findIndex((seat, i) => i > 0 && seat.index - sorted[i - 1].index > 1);
  return cut > 0 ? [...sorted.slice(cut), ...sorted.slice(0, cut)] : sorted;
}

/**
 * Outline of a group of seats (a sector, a ring of a sector, or an area) that FOLLOWS THE REAL ROWS instead of wrapping them in a convex hull:
 * inner row first→last seat, then the last seat of every row, the outer row back last→first, then the first seat of every row.
 * Every vertex is a seat of the group and every edge lies on a row or joins the end seats of the rows, so no edge can cut a row diagonally.
 * Rows are taken in the order tier L (row 0…) then tier U (row 0…), i.e. from the pitch outwards. → [[x, z]…]
 */
export function rowContour(seats, { tolerance = CONTOUR_TOLERANCE, endTolerance = CONTOUR_END_TOLERANCE } = {}) {
  const rows = new Map();
  for (const seat of seats) { const key = `${seat.tier === 'L' ? 0 : 1}|${String(seat.row).padStart(3, '0')}`; if (!rows.has(key)) rows.set(key, []); rows.get(key).push(seat); }
  const ordered = [...rows.keys()].sort().map(key => orderRow(rows.get(key)));
  const at = seat => [seat.x, seat.z];
  const n = ordered.length;
  if (!n) return [];
  const inner = ordered[0].map(at);
  if (n === 1) return simplifyOpen(inner, tolerance);
  const outer = ordered[n - 1].map(at).reverse();                                   // last → first seat of the outer row
  const lastEnds = [ordered[0].at(-1), ...ordered.slice(1, -1).map(row => row.at(-1)), ordered[n - 1].at(-1)].map(at);
  const firstEnds = [ordered[n - 1][0], ...ordered.slice(1, -1).map(row => row[0]).reverse(), ordered[0][0]].map(at);
  // Four pieces, each simplified on its own so the four corners (end seats of the inner and outer row) are always kept.
  const pieces = [simplifyOpen(inner, tolerance), simplifyOpen(lastEnds, endTolerance), simplifyOpen(outer, tolerance), simplifyOpen(firstEnds, endTolerance)];
  const ring = pieces.flatMap(piece => piece.slice(0, -1));                         // each piece ends where the next begins
  return ring.filter((p, i) => i === 0 || p[0] !== ring[i - 1][0] || p[1] !== ring[i - 1][1]);
}

/**
 * Height (y, metres) of every contour vertex: the vertices are real seats, and the rows rise with the rake of the stand (±3 m inside a ring, ±8 m for a whole sector),
 * so the outline must be drawn at the height of each vertex, not on one flat plane at the mean height (R2: the flat plane floated off the rows when seen obliquely).
 */
export function contourHeights(points, seats) {
  const byXZ = new Map(seats.map(seat => [`${seat.x},${seat.z}`, seat.y]));
  const mean = seats.length ? seats.reduce((s, seat) => s + seat.y, 0) / seats.length : 0;
  return points.map(([x, z]) => byXZ.get(`${x},${z}`) ?? mean);
}

/** → { west: { all, L, U }, … } each { points: [[x, z]…], heights: [y…] (one per point), y (mean), centre: [x, z] }. Outlines follow the seat rows (see rowContour), ≤ CONTOUR_MAX_POINTS points. */
export function sectorFootprints(seats) {
  const groups = new Map();
  for (const seat of seats) {
    for (const key of [`${seat.sector}|all`, `${seat.sector}|${seat.tier}`]) {
      if (!groups.has(key)) groups.set(key, { seats: [], y: 0 });
      const g = groups.get(key); g.seats.push(seat); g.y += seat.y;
    }
  }
  const out = {};
  for (const [key, g] of groups) {
    const [sector, tier] = key.split('|');
    const n = g.seats.length, cx = g.seats.reduce((s, p) => s + p.x, 0) / n, cz = g.seats.reduce((s, p) => s + p.z, 0) / n;
    const points = rowContour(g.seats);
    (out[sector] ??= {})[tier] = { points, heights: contourHeights(points, g.seats), y: g.y / n, centre: [cx, cz] };
  }
  return out;
}

/** Plan view with north up (north = +x → up, east = +z → right). Returns the SVG viewBox-space point. */
export const planPoint = ([x, z]) => [z, -x];
