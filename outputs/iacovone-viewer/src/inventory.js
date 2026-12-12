// Commercial availability, kept apart from seat geometry.
//
// A provider answers "what is the status of seat <id>?". The demo provider below is
// deterministic fake data; a real one only has to implement the same contract:
//
//   { id, label, isDemo, refresh(): Promise<void>, statusOf(seatId): SeatStatus,
//     summary({sector?, tier?}): Record<SeatStatus, number>, importSeasonTickets(ids): {applied, unknown} }
//
// Seat selection is NOT part of the inventory: see selection.js.
import { scoreboardBaySeats, NON_SELLABLE_REASON } from './scoreboard-bays.js';
export const SeatStatus = Object.freeze({
  AVAILABLE: 'AVAILABLE',
  SUBSCRIBER_RESERVED: 'SUBSCRIBER_RESERVED',
  SOLD: 'SOLD',
  BLOCKED: 'BLOCKED',
  HELD: 'HELD',
});
export const STATUS_LABEL = Object.freeze({
  AVAILABLE: 'Libero',
  SUBSCRIBER_RESERVED: 'Riservato abbonati',
  SOLD: 'Venduto',
  BLOCKED: 'Non vendibile',
  HELD: 'Trattenuto',
});
/** Only AVAILABLE seats can be offered to the public. Subscriber seats stay on the map but never here. */
export const isPubliclyAvailable = status => status === SeatStatus.AVAILABLE;

function hash(text) {                       // FNV-1a → [0,1)
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

// Share of seats per stand: [subscriber, sold]. Demonstration values only.
const MIX = { west: [0.46, 0.2], east: [0.3, 0.22], north: [0.38, 0.24], south: [0.12, 0.16] };

export function createDemoInventoryProvider({ seats, seed = 'demo-v1', subscriberIds = null } = {}) {
  const status = new Map();
  const known = new Set(seats.map(seat => seat.id));
  const nonSellable = scoreboardBaySeats(seats);          // R3: ids kept, never offered (BLOCKED = «Non vendibile»)
  const generate = () => {
    status.clear();
    for (const seat of seats) {
      const [sub, sold] = MIX[seat.sector];
      const block = hash(`${seed}|${seat.sector}|${seat.tier}|${seat.row}|${Math.floor(seat.index / 6)}`);   // blocks of ~6 seats sell together
      const jitter = hash(`${seed}|${seat.id}`);
      let value = SeatStatus.AVAILABLE;
      if (seat.row === 0 && jitter < 0.5) value = SeatStatus.BLOCKED;            // first row: obstructed by the parapet
      else if (block < sub) value = jitter < 0.92 ? SeatStatus.SUBSCRIBER_RESERVED : SeatStatus.AVAILABLE;
      else if (block < sub + sold) value = jitter < 0.9 ? SeatStatus.SOLD : SeatStatus.AVAILABLE;
      else if (jitter < 0.012) value = SeatStatus.BLOCKED;
      else if (jitter < 0.035) value = SeatStatus.HELD;
      status.set(seat.id, value);
    }
    if (subscriberIds) importSeasonTickets(subscriberIds);
    for (const id of nonSellable.keys()) status.set(id, SeatStatus.BLOCKED);
  };
  function importSeasonTickets(ids) {
    const unknown = [];
    let applied = 0;
    for (const id of ids) {
      if (!known.has(id)) { unknown.push(id); continue; }
      if (nonSellable.has(id)) continue;                                  // a structural non-sellable seat never becomes a subscriber seat
      status.set(id, SeatStatus.SUBSCRIBER_RESERVED); applied++;
    }
    return { applied, unknown };
  }
  generate();
  return {
    id: 'demo', label: 'Inventario dimostrativo', isDemo: true,
    async refresh() { /* a real provider would call its API here */ },
    statusOf: id => status.get(id) ?? SeatStatus.BLOCKED,
    /** why a seat is not sellable, when the reason is structural (null otherwise) */
    reasonOf: id => nonSellable.has(id) ? NON_SELLABLE_REASON : null,
    importSeasonTickets,
    summary({ sector, tier } = {}) {
      const counts = Object.fromEntries(Object.values(SeatStatus).map(key => [key, 0]));
      for (const seat of seats) {
        if ((sector && seat.sector !== sector) || (tier && seat.tier !== tier)) continue;
        counts[status.get(seat.id)]++;
      }
      return counts;
    },
  };
}
