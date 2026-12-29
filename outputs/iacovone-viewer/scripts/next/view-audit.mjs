// NX seat-view audit: for sampled seats (every 8th + the last 4 rows of every sector/tier) run the app's own analysis (render/sight.js): 63 grass points over the whole pitch plus the framed view,
// against what is drawn and opaque from the seat (roof steel, tunnel, scoreboards, structure; faded roof and hidden facade excluded). Reports, per sector/tier/row, seats losing any point,
// and how many lose ≥10 % / ≥40 % of the pitch, by blocker.
import { writeFile } from 'node:fs/promises'; import { openNx } from './nx-lib.mjs'; import { sleep } from '../v9/cdp.mjs';
const { page, errors, ready } = await openNx({ uncapped: false }); if (!ready) throw new Error('not ready');
const pick = await page.evaluate(`(() => { const s = window.__nx.store, n = s.count, set = new Set(); const maxRow = {}; for (let i = 0; i < n; i++) { const k = s.sector[i] + '|' + s.tier[i]; maxRow[k] = Math.max(maxRow[k] ?? 0, s.row[i]); }
  for (let i = 0; i < n; i++) { const k = s.sector[i] + '|' + s.tier[i]; if (i % 8 === 0 || s.row[i] >= maxRow[k] - 3) set.add(i); } return [...set]; })()`);
const results = []; const t0 = Date.now();
for (let a = 0; a < pick.length; a += 250) { const part = await page.evaluate(`(() => { const nx = window.__nx, s = nx.store, ids = ${JSON.stringify(pick.slice(a, a + 250))}; return ids.map(i => { const r = nx.analyzeView(i); return [i, r.blocked, r.near ? 1 : 0, r.blocker, r.pitch, r.pitchBlocker]; }); })()`); results.push(...part); await sleep(20); }
const meta = await page.evaluate(`(() => { const s = window.__nx.store; return { sectors: s.sectorNames ?? null, rows: Array.from(window.__nx.store.row), sector: Array.from(window.__nx.store.sector), tier: Array.from(window.__nx.store.tier), status: Array.from(window.__nx.store.status) }; })()`);
const agg = {}; const names = {};
for (const [i, blocked, near, blocker] of results) { const key = `${meta.sector[i]}|${meta.tier[i]}`; const row = meta.rows[i]; const g = (agg[key] ??= {}); const c = (g[row] ??= { n: 0, anyBlocked: 0, near: 0, avgBlockedOf5: 0 }); c.n++; c.anyBlocked += blocked > 0; c.near += near; c.avgBlockedOf5 += blocked; if (blocker) names[blocker] = (names[blocker] ?? 0) + 1; }
for (const g of Object.values(agg)) for (const c of Object.values(g)) c.avgBlockedOf5 = +(c.avgBlockedOf5 / c.n).toFixed(2);
const sb = { total: 0, byStatus: {}, sampleIds: [] }; const ids = await page.evaluate(`Array.from(window.__nx.store.ids)`); for (const [i, , , blocker] of results) if (/V10SB/.test(blocker)) { sb.total++; sb.byStatus[meta.status[i]] = (sb.byStatus[meta.status[i]] ?? 0) + 1; if (sb.sampleIds.length < 12) sb.sampleIds.push(ids[i]); }
const share = min => { const list = results.filter(r => r[4] >= min), by = {}; for (const r of list) by[r[5]] = (by[r[5]] ?? 0) + 1; return { seats: list.length, free: list.filter(r => meta.status[r[0]] === 0).length, by }; };
const total = results.length, anyB = results.filter(r => r[1] > 0).length, nearN = results.filter(r => r[2]).length;
const out = { sampled: total, seconds: (Date.now() - t0) / 1000, anyBlocked: anyB, pitchOver10pc: share(0.1), pitchOver40pc: share(0.4), nearBlocked: nearN, blockerNames: names, scoreboardBlocked: sb, perSectorTierRow: agg, errors: errors() };
await writeFile('../../docs/next-experience/nx2/view-audit.json', JSON.stringify(out, null, 1)); console.log(JSON.stringify({ sb, sampled: total, anyBlocked: anyB, over10: out.pitchOver10pc, over40: out.pitchOver40pc, nearBlocked: nearN, names, errors: out.errors }));
for (const [k, g] of Object.entries(agg)) { const rows = Object.keys(g).map(Number).sort((a, b) => a - b); console.log(k, rows.filter(r => g[r].anyBlocked).map(r => `${r}:${g[r].anyBlocked}/${g[r].n}${g[r].near ? '(near ' + g[r].near + ')' : ''}`).join(' ') || 'no obstructed rows'); }
await page.close();
