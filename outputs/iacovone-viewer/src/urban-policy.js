/*
 Urban scene policy: which OSM-derived objects belong to the active scene.
 Pure functions (no three.js), shared by the viewer, the audit script and the tests.
 The source data (GeoJSON / GLB nodes) is never edited: objects are classified at load time.

   exclusion zone  stadium hull (plan view) + EXCLUSION_MARGIN: nothing from the urban context may stand inside.
                   Objects there are obsolete data (the pre-renovation stadium annexes were mapped in OSM in 2016) → excluded.
   zone A  near environment    ≤ NEAR_MAX m from the hull: full detail
   zone B  medium environment  ≤ MEDIUM_MAX m: kept, simplified by the viewer's batching
   zone C  background          beyond: left out of the active scene (still in the GLB and the GeoJSON)
*/
export const URBAN_CONFIG = { exclusionMargin: 3, nearMax: 150, mediumMax: 330 };

export function convexHull(points) {                       // points: [x, z][]
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = []; for (const q of p) { while (lower.length >= 2 && cross(lower.at(-2), lower.at(-1), q) <= 0) lower.pop(); lower.push(q); }
  const upper = []; for (const q of p.reverse()) { while (upper.length >= 2 && cross(upper.at(-2), upper.at(-1), q) <= 0) upper.pop(); upper.push(q); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}
export function pointInPolygon(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
export function distanceToSegment(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
  const t = l2 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2)) : 0;
  return Math.hypot(px - (a[0] + t * dx), pz - (a[1] + t * dz));
}
/** Distance from a point to a polygon: 0 inside, otherwise to the nearest edge. */
export function distanceToPolygon(poly, x, z) {
  if (pointInPolygon(poly, x, z)) return 0;
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) best = Math.min(best, distanceToSegment(x, z, poly[i], poly[(i + 1) % poly.length]));
  return best;
}
/** Minimum distance between a set of footprint points and the polygon (0 if any point is inside, or an edge crosses). */
export function footprintDistance(poly, pts) {
  let best = Infinity;
  for (const [x, z] of pts) best = Math.min(best, distanceToPolygon(poly, x, z));
  // an edge of the hull may cross a footprint that has no vertex inside (long thin buildings): test hull vertices against the footprint hull
  if (best > 0 && pts.length > 2) { const fp = convexHull(pts); if (poly.some(([x, z]) => pointInPolygon(fp, x, z))) best = 0; }
  return best;
}
export const isUrbanContext = name => /^URB_(building|roof|tree|hero_tree|bench|promenade|parking|road|terrain|campoB)/.test(name);
export const isIntrusionCandidate = name => /^URB_(building|roof|tree|hero_tree|bench)/.test(name);

/**
 * Classifies an urban object by footprint points against the stadium hull.
 * @returns {{zone:'EXCLUDED'|'A'|'B'|'C', distance:number}}
 */
export function classifyUrban(name, footprint, hull, config = URBAN_CONFIG) {
  const distance = footprintDistance(hull, footprint);
  if (isIntrusionCandidate(name) && distance < config.exclusionMargin) return { zone: 'EXCLUDED', distance };
  return { zone: distance <= config.nearMax ? 'A' : distance <= config.mediumMax ? 'B' : 'C', distance };
}
