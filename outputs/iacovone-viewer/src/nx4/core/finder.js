// NX-4 · Best seats. Candidates are windows of REAL neighbours (model.next), so a group never spans a stair, an aisle, a block boundary or a missing seat. Score = view estimate + wishes of the visitor − small costs (price, seats left alone).
import { EXACT as Math } from '../../exact.js';
import { ST } from './status.js';
import { rate } from './view-score.js';
export const BANDS = [{ id: 'all', label: 'Qualsiasi', max: Infinity }];

/** @param q { count, max price each, sector (0–3|null), tier (0|1|null), row ([from, to]|null), position 'centre'|'side'|null, aisle, access, block, together (default true), exclude } */
export function findSeats({ model: m, status, price, views = null, scores = null }, q, limit = 3) {
  const N = Math.max(1, q.count | 0), ok = i => i >= 0 && status[i] === ST.FREE && !(q.exclude?.has(i)) && price[i] <= (q.max ?? Infinity), fits = i => (q.sector == null || m.sector[i] === q.sector) && (q.tier == null || m.tier[i] === q.tier) && (q.block == null || m.block[i] === q.block) && (!q.row || (m.row[i] >= q.row[0] && m.row[i] <= q.row[1])), sc = scores ?? { get: i => rate(m, i, views) }, out = [];
  for (let i = 0; i < m.n; i++) { if (!ok(i) || !fits(i)) continue; const w = [i]; let j = i; while (w.length < N) { j = m.next[j]; if (!ok(j) || !fits(j)) break; w.push(j); } if (w.length < N) continue; if (q.access && !w.some(k => m.access[k])) continue; if (!q.access && w.some(k => m.access[k])) continue;
    let s = 0, worst = 1e9, cost = 0, side = 0; for (const k of w) { const r = sc.get(k); if (q.clear && r.partial) { worst = -1; break; } s += r.score; worst = Math.min(worst, r.score); cost += price[k]; side += r.side; } if (worst < 0) continue; s /= N; cost /= N; side /= N; const a = m.prev[i], b = m.next[w[N - 1]], edge = m.aisle[i] || m.aisle[w[N - 1]];
    let v = 0.7 * s + 0.3 * worst; if (q.position === 'centre') v += 16 * (1 - side); if (q.position === 'side') v += 16 * side; if (q.aisle) v += edge ? 14 : -10; v -= cost * 0.10; if (ok(a) && !ok(m.prev[a])) v -= 5; if (ok(b) && !ok(m.next[b])) v -= 5; out.push({ seats: w, value: v, score: Math.round(s), price: cost, edge: !!edge }); }
  out.sort((x, y) => y.value - x.value); const pick = []; for (const c of out) { if (pick.length >= limit) break; const b = m.block[c.seats[0]]; if (pick.some(p => m.block[p.seats[0]] === b && (q.block == null || Math.abs(m.order[p.seats[0]] - m.order[c.seats[0]]) < 12 + N))) continue; pick.push(c); }
  if (pick.length < limit) for (const c of out) { if (pick.length >= limit) break; if (!pick.some(p => p.seats.some(k => c.seats.includes(k)))) pick.push(c); }
  return pick;
}
/** nothing found: which single wish to give up, most useful first. Every proposal is a real result, with its price */
export function alternatives(ctx, q) {
  const tries = [], N = q.count, add = (label, change, kind) => { const r = findSeats(ctx, { ...q, ...change }, 1)[0]; if (r) tries.push({ kind, label, change, result: r }); };
  if (q.row) add('In un’altra fila', { row: null }, 'row'); if (q.aisle) add('Lontano dal corridoio', { aisle: false }, 'aisle'); if (q.block != null) add('In un altro blocco dello stesso settore', { block: null }, 'block'); if (q.sector != null || q.tier != null) add('In un altro settore', { sector: null, tier: null, block: null, row: null }, 'sector'); if (q.max < Infinity) add('Con un prezzo più alto', { max: Infinity }, 'price');
  if (q.clear) add('Anche con visuale limitata', { clear: false }, 'clear');
  if (N > 1) { const half = Math.ceil(N / 2), a = findSeats(ctx, { ...q, count: half }, 1)[0]; if (a) { const used = new Set([...(q.exclude ?? []), ...a.seats]), all = findSeats(ctx, { ...q, count: N - half, exclude: used, sector: ctx.model.sector[a.seats[0]], tier: ctx.model.tier[a.seats[0]] }, 12), m = ctx.model, d = r => Math.hypot(m.x[r.seats[0]] - m.x[a.seats[0]], m.z[r.seats[0]] - m.z[a.seats[0]], m.y[r.seats[0]] - m.y[a.seats[0]]), b = all.sort((x, y) => d(x) - d(y))[0]; if (b) tries.push({ kind: 'split', label: `Gruppo diviso: ${half} + ${N - half} posti vicini`, change: null, result: { seats: [...a.seats, ...b.seats], score: Math.round((a.score * half + b.score * (N - half)) / N), price: (a.price * half + b.price * (N - half)) / N, split: [half, N - half] } }); } }
  return tries.slice(0, 3);
}
