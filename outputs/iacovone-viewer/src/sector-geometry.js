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

/** → { west: { all, L, U }, … } each { points: [[x, z]…], y, centre: [x, z] }. Hulls are thinned to ≤ 24 points. */
export function sectorFootprints(seats) {
  const groups = new Map();
  for (const seat of seats) {
    for (const key of [`${seat.sector}|all`, `${seat.sector}|${seat.tier}`]) {
      if (!groups.has(key)) groups.set(key, { pts: [], y: 0 });
      const g = groups.get(key); g.pts.push([seat.x, seat.z]); g.y += seat.y;
    }
  }
  const out = {};
  for (const [key, g] of groups) {
    const [sector, tier] = key.split('|');
    let hull = convexHull(g.pts);
    if (hull.length > 24) { const step = hull.length / 24; hull = Array.from({ length: 24 }, (_, i) => hull[Math.floor(i * step)]); }
    const cx = g.pts.reduce((s, p) => s + p[0], 0) / g.pts.length, cz = g.pts.reduce((s, p) => s + p[1], 0) / g.pts.length;
    (out[sector] ??= {})[tier] = { points: hull, y: g.y / g.pts.length, centre: [cx, cz] };
  }
  return out;
}

/** Plan view with north up (north = +x → up, east = +z → right). Returns the SVG viewBox-space point. */
export const planPoint = ([x, z]) => [z, -x];
