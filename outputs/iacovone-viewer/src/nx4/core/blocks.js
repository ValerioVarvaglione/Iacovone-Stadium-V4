// NX-4 · Blocks: the parts of a stand between two real aisles. They come from the openings of the corrected bowl (docs/nx3, photos), so a block never spans a stair. Their numbers are OURS (1 = first from the left looking at the stand from the pitch): no official plan is known.
import { OPENINGS, REAL } from '../../lab/stadium-real.js';
const L_CUT = 3.35, U_CUT = 3.7;                                                     // far side of the aisle that follows each opening
const cutsX = { 0: REAL.lowerVomX.map(c => c + L_CUT), 1: REAL.stairsX.map(c => c + U_CUT) }, cutsZ = { 0: REAL.lowerVomZ.map(c => c + L_CUT), 1: REAL.stairsZ.map(c => c + U_CUT) };
const MIN = 45;                                                                      // smaller pieces join their neighbour: no block of a few seats
void OPENINGS;

export function deriveBlocks(m) {
  const groups = new Map(), key = i => { const p = m.places[m.place[i]], t = m.tier[i], ew = m.sector[i] < 2; let a;                               // position along the stand, left → right as seen from the pitch
    if (ew) a = cutsX[t].filter(c => p.x > c).length; else a = p.side.length === 2 ? (p.z > 0 ? 90 + (Math.abs(p.x) - Math.abs(p.z) < 26.65 ? 1 : 0) : -90 - (Math.abs(p.x) - Math.abs(p.z) < 26.65 ? 1 : 0)) : cutsZ[t].filter(c => p.z > c).length;
    return `${m.sector[i]}|${t}|${a}`; };
  /* seats that touch stay together: at the corners the dividing line has no stair, so an unbroken run goes whole to the side where most of it is */
  const home = new Array(m.n); for (let i = 0; i < m.n; i++) { if (m.place[i] < 0 || m.prev[i] >= 0) continue; const run = [], votes = new Map(); for (let j = i; j >= 0; j = m.next[j]) { run.push(j); const k = key(j); votes.set(k, (votes.get(k) ?? 0) + 1); } const best = [...votes].sort((a, b) => b[1] - a[1])[0][0]; for (const j of run) home[j] = best; }
  for (let i = 0; i < m.n; i++) { if (m.place[i] < 0) continue; const k = home[i] ?? key(i); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); }
  const stands = new Map(); for (const [k, list] of groups) { const [s, t, a] = k.split('|').map(Number), q = `${s}|${t}`; if (!stands.has(q)) stands.set(q, []); stands.get(q).push({ a, list }); }
  const blocks = [];
  for (const [q, parts] of [...stands].sort()) { const [s, t] = q.split('|').map(Number); parts.sort((x, y) => x.a - y.a);
    for (let i = 0; i < parts.length; i++) if (parts[i].list.length < MIN && parts.length > 1) { const near = i === 0 ? 1 : i === parts.length - 1 || parts[i - 1].list.length <= parts[i + 1].list.length ? i - 1 : i + 1; parts[near].list.push(...parts[i].list); parts.splice(i, 1); i = -1; }
    /* looking at the stand from the pitch: west (z < 0) has north on the right, east has north on the left, north (x > 0) has east on the right, south has east on the left */
    if (s === 1 || s === 3) parts.reverse();
    parts.forEach((p, k) => { const id = blocks.length, list = p.list.sort((a, b) => m.order[a] - m.order[b]); let x = 0, y = 0, z = 0; for (const i of list) { x += m.x[i]; y += m.y[i]; z += m.z[i]; m.block[i] = id; } const N = list.length; blocks.push({ id, sector: s, tier: t, n: k + 1, of: parts.length, seats: list, x: x / N, y: y / N, z: z / N }); }); }
  return { blocks };
}
