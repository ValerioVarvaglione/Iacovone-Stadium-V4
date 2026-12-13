// NX · Uniform 2-D grid over (x, z) with counting-sort buckets. Build O(n), query O(cells + results). No per-seat objects, no allocation in the hot path (callers reuse the output array).
export function createGrid(x, z, count, cell = 6) {
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < count; i++) { if (x[i] < minX) minX = x[i]; if (x[i] > maxX) maxX = x[i]; if (z[i] < minZ) minZ = z[i]; if (z[i] > maxZ) maxZ = z[i]; }
  const nx = Math.max(1, Math.ceil((maxX - minX) / cell) + 1), nz = Math.max(1, Math.ceil((maxZ - minZ) / cell) + 1), cells = nx * nz;
  const start = new Uint32Array(cells + 1), cellOf = new Uint32Array(count), items = new Uint32Array(count);
  for (let i = 0; i < count; i++) { const c = Math.floor((z[i] - minZ) / cell) * nx + Math.floor((x[i] - minX) / cell); cellOf[i] = c; start[c + 1]++; }
  for (let c = 0; c < cells; c++) start[c + 1] += start[c];
  const fill = start.slice(0, cells); for (let i = 0; i < count; i++) items[fill[cellOf[i]]++] = i;
  const clampX = v => Math.min(nx - 1, Math.max(0, v)), clampZ = v => Math.min(nz - 1, Math.max(0, v));
  /** Items whose cell intersects the box [x0,x1]×[z0,z1] (a superset: callers filter exactly). Appends to `out` (length reset). */
  function queryBox(x0, z0, x1, z1, out) {
    out.length = 0; if (x1 < minX || x0 > maxX + cell || z1 < minZ || z0 > maxZ + cell) return out;
    const cx0 = clampX(Math.floor((x0 - minX) / cell)), cx1 = clampX(Math.floor((x1 - minX) / cell)), cz0 = clampZ(Math.floor((z0 - minZ) / cell)), cz1 = clampZ(Math.floor((z1 - minZ) / cell));
    for (let cz = cz0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) { const c = cz * nx + cx; for (let k = start[c]; k < start[c + 1]; k++) out.push(items[k]); }
    return out;
  }
  const queryRadius = (cx, cz, r, out) => queryBox(cx - r, cz - r, cx + r, cz + r, out);
  return { cell, nx, nz, cells, minX, minZ, maxX, maxZ, start, items, cellOf, queryBox, queryRadius, cellCenter: c => [minX + ((c % nx) + 0.5) * cell, minZ + (Math.floor(c / nx) + 0.5) * cell] };
}
