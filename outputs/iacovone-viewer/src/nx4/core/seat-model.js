// NX-4 · The seats on sale, seen as physical places. Joins layer 1 (inventory, 15,512 historic ids) with layer 3 (places of the corrected bowl) through layer 4 (mapping). Read only: no id, coordinate or relation is changed here.
// Two seats are neighbours only when their PLACES are: same physical row, nothing between them, less than 75 cm apart. Seat numbers are never used for that.
import { EXACT as Math } from '../../exact.js';
import { createSeatLayout } from '../../seat-layout.js';
import { placedSeats } from '../../lab/seat-placement.js';
import { mapInventory, ROWS } from '../../lab/seat-mapping.js';
import { scoreboardBaySeats } from '../../scoreboard-bays.js';
import { deriveBlocks } from './blocks.js';

export const SECTORS = ['west', 'east', 'north', 'south'], TIERS = ['L', 'U'];
export const NEIGHBOUR_MAX = 0.75;                                                   // metres between two seats without anything in between (pitch of the bowl: 0.50)
export const EYE = 1.2;                                                              // metres above the step: seated adult, ESTIMATED

export function createSeatModel() {
  const seats = createSeatLayout(), places = placedSeats(), { pairs, unplaced, unused } = mapInventory(seats, places, ROWS), n = seats.length;
  const placeIndex = new Map(places.map((p, i) => [p.id, i])), byId = new Map(seats.map((s, i) => [s.id, i]));
  const m = { n, seats, places, ids: seats.map(s => s.id), sector: new Uint8Array(n), tier: new Uint8Array(n), row: new Uint8Array(n), number: new Uint16Array(n), place: new Int32Array(n).fill(-1), seatOfPlace: new Int32Array(places.length).fill(-1), next: new Int32Array(n).fill(-1), prev: new Int32Array(n).fill(-1), aisle: new Uint8Array(n), order: new Float32Array(n), physicalRow: new Uint8Array(n), block: new Int16Array(n).fill(-1), access: new Uint8Array(n), structural: new Uint8Array(n), x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), yaw: new Float32Array(n), byId, unplaced: unplaced.map(s => byId.get(s.id)), unusedPlaces: unused.length };
  seats.forEach((s, i) => { m.sector[i] = SECTORS.indexOf(s.sector); m.tier[i] = TIERS.indexOf(s.tier); m.row[i] = s.row + 1; m.number[i] = s.index + 1; });
  for (const [s, p] of pairs) { const i = byId.get(s.id), k = placeIndex.get(p.id); m.place[i] = k; m.seatOfPlace[k] = i; m.x[i] = p.x; m.y[i] = p.floorY; m.z[i] = p.z; m.yaw[i] = p.yaw; m.physicalRow[i] = p.row; }
  /* places come out of the generator in order along each row: consecutive entries are consecutive seats */
  const gapAfter = k => { const a = places[k], b = places[k + 1]; return !b || b.tier !== a.tier || b.row !== a.row || Math.hypot(b.x - a.x, b.z - a.z) > NEIGHBOUR_MAX; };
  for (let k = 0; k < places.length; k++) { const i = m.seatOfPlace[k]; if (i < 0) continue; m.order[i] = k; const end = gapAfter(k), start = k === 0 || gapAfter(k - 1); if (end || start) m.aisle[i] = 1; if (end) continue; const j = m.seatOfPlace[k + 1]; if (j >= 0 && m.sector[j] === m.sector[i] && m.row[j] === m.row[i]) { m.next[i] = j; m.prev[j] = i; } }
  for (const id of scoreboardBaySeats(seats).keys()) m.structural[byId.get(id)] = 1;       // decision kept from V10 R3: seats of the scoreboard bays are not sold
  for (let i = 0; i < n; i++) if (m.place[i] >= 0 && places[m.place[i]].vip) m.structural[i] = 2;
  Object.assign(m, deriveBlocks(m)); m.blockOfPlace = placeBlocks(m);
  /* DEMO accessibility attribute, independent from availability: first physical row next to an aisle, at the ends of the straight stands. No document says where the real spaces are */
  for (const b of m.blocks) if (b.tier === 0) { const l = b.seats.filter(i => m.physicalRow[i] === 0 && m.aisle[i]); for (const i of l.slice(0, 2)) m.access[i] = 1; }
  return m;
}
export const seatAt = (m, i) => ({ i, id: m.ids[i], sector: SECTORS[m.sector[i]], tier: TIERS[m.tier[i]], row: m.row[i], number: m.number[i], block: m.block[i], mapped: m.place[i] >= 0, aisle: !!m.aisle[i], access: !!m.access[i] });
/** real neighbours only */
export const areTogether = (m, list) => { const s = [...list].sort((a, b) => m.order[a] - m.order[b]); for (let k = 0; k + 1 < s.length; k++) if (m.next[s[k]] !== s[k + 1]) return false; return s.length > 0; };
/** longest runs of neighbours; used by the finder and by the inventory report */
export function runs(m) { const out = []; for (let i = 0; i < m.n; i++) { if (m.place[i] < 0 || m.prev[i] >= 0) continue; const r = [i]; for (let j = m.next[i]; j >= 0; j = m.next[j]) r.push(j); out.push(r); } return out; }

/** NX-4.1 · the block of EVERY physical place, also of those without an id: the area a person points at has no holes. It says where a place is, never that it is on sale.
    An unbroken run goes whole to the block most of it already belongs to; a run without ids goes to the block of the nearest seat of the same stand and ring */
export function placeBlocks(m) { const P = m.places, out = new Int16Array(P.length).fill(-1); for (let i = 0; i < m.n; i++) if (m.place[i] >= 0) out[m.place[i]] = m.block[i];
  for (const [a, b] of placeRuns(P)) { const v = new Map(); for (let k = a; k <= b; k++) if (out[k] >= 0) v.set(out[k], (v.get(out[k]) ?? 0) + 1); let id = -1; if (v.size) id = [...v].sort((x, y) => y[1] - x[1])[0][0]; else { const c = P[(a + b) >> 1], s = SECTORS.indexOf(c.sector), t = TIERS.indexOf(c.tier); let d = 1e9; for (const B of m.blocks) if (B.sector === s && B.tier === t) for (let q = 0; q < B.seats.length; q += 3) { const i = B.seats[q], e = Math.hypot(m.x[i] - c.x, m.z[i] - c.z); if (e < d) { d = e; id = B.id; } } } for (let k = a; k <= b; k++) if (out[k] < 0) out[k] = id; }
  return out; }
/** [first, last] of every unbroken run of physical places: a stair, an aisle or an opening ends it */
export function placeRuns(P) { const out = []; let a = 0; for (let k = 0; k < P.length; k++) { const p = P[k], q = P[k + 1]; if (!q || q.tier !== p.tier || q.row !== p.row || q.sector !== p.sector || Math.hypot(q.x - p.x, q.z - p.z) > NEIGHBOUR_MAX) { out.push([a, k]); a = k + 1; } } return out; }
