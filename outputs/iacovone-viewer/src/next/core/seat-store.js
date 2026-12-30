// NX · SeatStore — the single, renderer-independent source of truth for seat geometry and state.
// Struct-of-arrays (typed arrays), one entry per seat, addressed by a dense integer `index`. Nothing here knows about Three.js, the DOM or Iacovone:
// a venue only has to provide seats { id, x, y, z, floorY, yaw, sector, tier, row, index } (see stadium-config.js). Seat ids are NEVER generated or changed here.
export const Status = Object.freeze({ AVAILABLE: 0, SOLD: 1, RESERVED: 2, BLOCKED: 3, HELD: 4 });          // graphic/commercial states (selection is separate: SelectionStore)
export const STATUS_NAME = ['AVAILABLE', 'SOLD', 'RESERVED', 'BLOCKED', 'HELD'];

export function createSeatStore(seats, { sectors, tiers } = {}) {
  const n = seats.length;
  const sectorList = sectors ?? [...new Set(seats.map(s => s.sector))], tierList = tiers ?? [...new Set(seats.map(s => s.tier))];
  const sectorIndex = new Map(sectorList.map((s, i) => [s, i])), tierIndex = new Map(tierList.map((t, i) => [t, i]));
  const x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n), floorY = new Float32Array(n), yaw = new Float32Array(n);
  const sector = new Uint8Array(n), tier = new Uint8Array(n), row = new Uint8Array(n), seatNo = new Uint16Array(n), status = new Uint8Array(n), price = new Uint16Array(n);
  const ids = new Array(n), byId = new Map(), lanes = new Map(), laneOf = new Int32Array(n), posInLane = new Int32Array(n), laneList = [];
  const first = seats.some(s => s.index === 0) ? 1 : 0;   // number SHOWN: a row that is counted from 0 in the data is shown from 1 (no "posto 0"). Demo numbering: ids, index and order stay as they are, and an official number will replace it here
  for (let i = 0; i < n; i++) {
    const s = seats[i]; ids[i] = s.id; byId.set(s.id, i);
    x[i] = s.x; y[i] = s.y; z[i] = s.z; floorY[i] = s.floorY ?? s.y - 0.12; yaw[i] = s.yaw ?? 0;
    sector[i] = sectorIndex.get(s.sector); tier[i] = tierIndex.get(s.tier); row[i] = s.row; seatNo[i] = s.index + first;
    const key = `${s.sector}|${s.tier}|${s.row}`; let lane = lanes.get(key); if (!lane) { lane = { key, items: [] }; lanes.set(key, lane); laneList.push(lane); }
    lane.items.push(i);
  }
  // Rows are closed rings numbered from one corner: the sector that contains that corner gets the first and the last numbers of the ring. Start its row at the real gap, so that neighbours in the stand are neighbours in the list (ids and numbers unchanged).
  const gapAt = (l, k) => { const a = l[k], b = l[(k + 1) % l.length]; return Math.hypot(x[a] - x[b], z[a] - z[b]); };
  const unwrap = lane => { const l = lane.items; if (l.length < 3 || gapAt(l, l.length - 1) > 3) return; let at = -1, best = 10; for (let k = 0; k < l.length - 1; k++) { const d = gapAt(l, k); if (d > best) { best = d; at = k; } } if (at >= 0) lane.items = [...l.slice(at + 1), ...l.slice(0, at + 1)]; };
  laneList.forEach((lane, li) => { lane.items.sort((a, b) => seatNo[a] - seatNo[b]); unwrap(lane); lane.items.forEach((si, p) => { laneOf[si] = li; posInLane[si] = p; }); });
  const bounds = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, minY: Infinity, maxY: -Infinity };
  for (let i = 0; i < n; i++) { bounds.minX = Math.min(bounds.minX, x[i]); bounds.maxX = Math.max(bounds.maxX, x[i]); bounds.minZ = Math.min(bounds.minZ, z[i]); bounds.maxZ = Math.max(bounds.maxZ, z[i]); bounds.minY = Math.min(bounds.minY, y[i]); bounds.maxY = Math.max(bounds.maxY, y[i]); }
  // Adjacent = consecutive in the same row with no aisle gap (distance ≈ one seat pitch).
  const adjacent = (a, b) => a !== b && laneOf[a] === laneOf[b] && Math.hypot(x[a] - x[b], z[a] - z[b]) < 1.35;
  /** next/previous seat in the same row (delta ±1…); returns -1 at the end of the row (no wrap-around, unlike R3 neighbour()). */
  const step = (i, delta) => { const lane = laneList[laneOf[i]].items, p = posInLane[i] + delta; return p < 0 || p >= lane.length ? -1 : lane[p]; };
  /** Up to `count` seats in one row, contiguous and passing `ok(index)`, starting at/around `from` (grows to both sides). */
  function block(from, count, ok = () => true) {
    if (!ok(from)) return [];
    const out = [from]; let l = from, r = from;
    while (out.length < count) {
      const nr = step(r, 1), nl = step(l, -1), canR = nr >= 0 && adjacent(r, nr) && ok(nr), canL = nl >= 0 && adjacent(l, nl) && ok(nl);
      if (canR) { out.push(nr); r = nr; } else if (canL) { out.unshift(nl); l = nl; } else break;
    }
    return out;
  }
  const laneKeyIndex = new Map(laneList.map((l, li) => [l.key, li]));
  /** seat in the row `d` rows behind (+) / ahead (−) of seat i, nearest to it in plan; -1 if that row does not exist */
  function nearInRow(i, d) { const li = laneKeyIndex.get(`${sectorList[sector[i]]}|${tierList[tier[i]]}|${row[i] + d}`); if (li === undefined) return -1; let best = -1, bd = Infinity; for (const k of laneList[li].items) { const dd = (x[k] - x[i]) ** 2 + (z[k] - z[i]) ** 2; if (dd < bd) { bd = dd; best = k; } } return best; }
  return { count: n, nearInRow, ids, byId, x, y, z, floorY, yaw, sector, tier, row, seatNo, status, price, sectors: sectorList, tiers: tierList, bounds, lanes: laneList, laneOf, posInLane, adjacent, step, block,
    indexOf: id => byId.get(id) ?? -1, idOf: i => ids[i], sectorName: i => sectorList[sector[i]], tierName: i => tierList[tier[i]] };
}
