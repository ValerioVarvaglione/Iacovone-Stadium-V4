// NX-3.2 · Layer 4 of 4: which physical place each inventory seat WOULD take in the corrected bowl. A proposal to study, never saved and never applied to the product.
// Rules: sector and tier never change · rows keep their order (17 rows onto 17, one to one; 12 onto 11, filled in order) · the order inside a row is kept · one seat, one place ·
// seats sold side by side stay side by side whenever the real aisles allow it. Inventory objects are only read.
import { EXACT as Math } from '../exact.js';
const angleKey = { west: s => s.x, east: s => -s.x, north: s => Math.atan2(s.z, s.x), south: s => -Math.atan2(s.z, -s.x) };   // increases in one direction along the whole sector, corners included
const GAP = 1.35;                                                               // metres: same rule as core/seat-store.js — farther than this there is an aisle between two seats

/** lays runs of neighbours (lengths L, wanted start positions) on m consecutive places; order kept, no overlap; a run is shifted to avoid straddling an aisle when there is room */
function layout(runs, want, places, gapAfter) {
  const m = places.length, out = []; let rest = runs.reduce((a, r) => a + r.length, 0), from = 0;
  runs.forEach((run, k) => { const L = run.length, last = m - rest, w = Math.max(from, Math.min(last, Math.round(want[k] - L / 2))); let best = w, cost = Infinity;
    const lo = Math.max(from, w - 14), hi = Math.min(last, w + 14); for (let s = lo; s <= hi; s++) { let c = Math.abs(s - w) * 0.05; for (let i = 0; i + 1 < L; i++) if (gapAfter[s + i]) c += 1; if (c < cost) { cost = c; best = s; } }
    run.forEach((seat, i) => out.push([seat, places[best + i]])); from = best + L; rest -= L; });
  return out;
}
/** @returns { pairs: [[inventorySeat, place]], unplaced: [inventorySeat], unused: [place] } */
export function mapInventory(seats, places, rowsOf) {
  const group = list => { const g = new Map(); for (const s of list) { const k = `${s.sector}|${s.tier}`; if (!g.has(k)) g.set(k, new Map()); const r = g.get(k); if (!r.has(s.row)) r.set(s.row, []); r.get(s.row).push(s); } return g; };
  const A = group(seats), B = group(places), pairs = [], unplaced = [];
  for (const [key, rows] of A) { const [sector, tier] = key.split('|'), f = angleKey[sector], real = B.get(key) ?? new Map(), nRows = rowsOf.real[tier], order = l => l.slice().sort((a, b) => f(a) - f(b));
    const P = Array.from({ length: nRows }, (_, t) => order(real.get(t) ?? [])), runsAll = []; let total = 0;
    for (const [, list] of [...rows].sort((a, b) => a[0] - b[0])) { const s = order(list); let run = [s[0]]; for (let i = 1; i < s.length; i++) { if (Math.hypot(s[i].x - s[i - 1].x, s[i].z - s[i - 1].z) < GAP) run.push(s[i]); else { runsAll.push(run); run = [s[i]]; } } runsAll.push(run); total += s.length; }
    const sameRows = rowsOf.inventory[tier] === nRows, capacity = P.reduce((a, p) => a + p.length, 0), fill = Math.min(1, total / (capacity || 1)), byRow = P.map(() => []), room = P.map(p => p.length); let cum = 0, t = 0, goal = P[0].length * fill;
    for (const run of runsAll) { let k; if (sameRows) k = run[0].row; else { while (t < nRows - 1 && cum + run.length / 2 > goal) goal += P[++t].length * fill; k = t; } cum += run.length;                       // 17 rows on 17: row stays the same; 12 on 11: rows fill in order
      while (k < nRows && room[k] < run.length) k++; if (k === nRows) { k = room.findIndex(x => x >= run.length); } if (k < 0) { unplaced.push(...run); continue; } room[k] -= run.length; byRow[k].push(run); }
    const mid = r => (f(r[0]) + f(r[r.length - 1])) / 2;
    byRow.forEach((runs, k) => { if (!runs.length) return; const p = P[k], gap = p.map((q, i) => i + 1 < p.length && Math.hypot(p[i + 1].x - q.x, p[i + 1].z - q.z) >= GAP); runs.sort((a, b) => mid(a) - mid(b)); const at = r => { const v = mid(r); let lo = 0, hi = p.length; while (lo < hi) { const m = (lo + hi) >> 1; if (f(p[m]) < v) lo = m + 1; else hi = m; } return lo; }; pairs.push(...layout(runs, runs.map(at), p, gap)); }); }
  const used = new Set(pairs.map(p => p[1].id)); return { pairs, unplaced, unused: places.filter(p => !used.has(p.id)) };
}
export const ROWS = { inventory: { L: 17, U: 12 }, real: { L: 17, U: 11 } };
