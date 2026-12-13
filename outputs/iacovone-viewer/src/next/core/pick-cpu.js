// NX · CPU screen-space seat picking. No GPU read-back, no per-seat objects, no allocation per call.
// A seat is a point (x, floorY + lift, z) with a physical radius; it is projected with the camera's view-projection matrix and compared with the pointer in CSS pixels.
// Two strategies share the same scoring: `brute` (project every seat) and `grid` (reject whole grid cells by projecting their 8 box corners first). A tap that lands on seats too small to hit
// (projected radius < minHitPx) returns { kind: 'zoom', index } so the caller can fly closer instead of guessing a seat (progressive zoom).
import { Status } from './seat-store.js';
const OUT = { kind: 'none', index: -1, distPx: Infinity, depth: Infinity, radiusPx: 0, candidates: 0 };

export function createCpuPicker(store, grid, { seatRadius = 0.32, lift = 0.45, maxDepth = 900 } = {}) {
  const { x, z, floorY } = store, n = store.count;
  // per-cell vertical range for corner projection
  const cellMinY = new Float32Array(grid.cells).fill(Infinity), cellMaxY = new Float32Array(grid.cells).fill(-Infinity);
  for (let i = 0; i < n; i++) { const c = grid.cellOf[i]; const y = floorY[i]; if (y < cellMinY[c]) cellMinY[c] = y; if (y + 1 > cellMaxY[c]) cellMaxY[c] = y + 1; }
  let tested = 0;
  /** vp: column-major 4×4 (three Matrix4.elements), cam: [x,y,z]; w,h: viewport CSS px; px,py: pointer CSS px (origin top-left). */
  function evaluate(i, vp, w, h, px, py, tolPx, best, filter) {
    const X = x[i], Y = floorY[i] + lift, Z = z[i];
    const cw = vp[3] * X + vp[7] * Y + vp[11] * Z + vp[15]; if (cw <= 0.05 || cw > maxDepth) return;
    const sx = (vp[0] * X + vp[4] * Y + vp[8] * Z + vp[12]) / cw, sy = (vp[1] * X + vp[5] * Y + vp[9] * Z + vp[13]) / cw;
    const ux = (sx * 0.5 + 0.5) * w, uy = (0.5 - sy * 0.5) * h; const dx = ux - px, dy = uy - py; const d2 = dx * dx + dy * dy;
    const radiusPx = seatRadius * vp[5] * h * 0.5 / cw; const reach = Math.max(tolPx, radiusPx * 1.2);          // finger tolerance never smaller than the seat itself
    if (d2 > reach * reach) return; tested++;
    if (filter && !filter(i)) return;
    // score: pixel distance normalised by reach, depth breaks ties (nearer seat wins), so a seat behind another one cannot steal the tap
    const score = Math.sqrt(d2) / reach + cw * 0.0004;
    if (score < best.score) { best.score = score; best.index = i; best.distPx = Math.sqrt(d2); best.depth = cw; best.radiusPx = radiusPx; }
  }
  const best = { score: Infinity, index: -1, distPx: 0, depth: 0, radiusPx: 0 };
  function finish(out, minHitPx) { out.candidates = tested; if (best.index < 0) { out.kind = 'none'; out.index = -1; return out; } out.index = best.index; out.distPx = best.distPx; out.depth = best.depth; out.radiusPx = best.radiusPx; out.kind = best.radiusPx < minHitPx ? 'zoom' : 'seat'; return out; }
  function pickBrute(vp, w, h, px, py, { tolPx = 22, minHitPx = 3, filter = null, out = { ...OUT } } = {}) {
    best.score = Infinity; best.index = -1; tested = 0; for (let i = 0; i < n; i++) evaluate(i, vp, w, h, px, py, tolPx, best, filter); return finish(out, minHitPx);
  }
  function pickGrid(vp, w, h, px, py, { tolPx = 22, minHitPx = 3, filter = null, out = { ...OUT } } = {}) {
    best.score = Infinity; best.index = -1; tested = 0;
    const { start, items, nx, cell, minX, minZ } = grid; const margin = tolPx + 6;
    for (let c = 0; c < grid.cells; c++) {
      if (start[c] === start[c + 1]) continue;
      const x0 = minX + (c % nx) * cell, z0 = minZ + Math.floor(c / nx) * cell, y0 = cellMinY[c], y1 = cellMaxY[c];
      let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity, behind = false;
      for (let k = 0; k < 8; k++) {
        const X = x0 + (k & 1 ? cell : 0), Y = k & 2 ? y1 : y0, Z = z0 + (k & 4 ? cell : 0), cw = vp[3] * X + vp[7] * Y + vp[11] * Z + vp[15];
        if (cw <= 0.05) { behind = true; break; }
        const u = ((vp[0] * X + vp[4] * Y + vp[8] * Z + vp[12]) / cw * 0.5 + 0.5) * w, v = (0.5 - (vp[1] * X + vp[5] * Y + vp[9] * Z + vp[13]) / cw * 0.5) * h;
        if (u < minU) minU = u; if (u > maxU) maxU = u; if (v < minV) minV = v; if (v > maxV) maxV = v;
      }
      if (!behind && (px < minU - margin || px > maxU + margin || py < minV - margin || py > maxV + margin)) continue;
      for (let k = start[c]; k < start[c + 1]; k++) evaluate(items[k], vp, w, h, px, py, tolPx, best, filter);
    }
    return finish(out, minHitPx);
  }
  return { pickBrute, pickGrid, pick: pickGrid, lastTested: () => tested,
    /** seats whose projected position falls inside a screen rectangle (lasso/marquee multi-select) */
    inRect(vp, w, h, x0, y0, x1, y1, out = []) { out.length = 0; for (let i = 0; i < n; i++) { const X = x[i], Y = floorY[i] + lift, Z = z[i], cw = vp[3] * X + vp[7] * Y + vp[11] * Z + vp[15]; if (cw <= 0.05 || cw > maxDepth) continue;
      const ux = ((vp[0] * X + vp[4] * Y + vp[8] * Z + vp[12]) / cw * 0.5 + 0.5) * w, uy = (0.5 - (vp[1] * X + vp[5] * Y + vp[9] * Z + vp[13]) / cw * 0.5) * h; if (ux >= x0 && ux <= x1 && uy >= y0 && uy <= y1 && store.status[i] === Status.AVAILABLE) out.push(i); } return out; } };
}
