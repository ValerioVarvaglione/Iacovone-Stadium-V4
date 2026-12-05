// The user's current choice. Deliberately separate from the inventory: it only stores ids
// and asks the provider whether a seat may be picked.
import { isPubliclyAvailable, SeatStatus } from './inventory.js';

export const MAX_SEATS = 6;

export function createSelection({ provider, index, maxSeats = MAX_SEATS }) {
  const chosen = new Set();
  const listeners = new Set();
  const emit = () => listeners.forEach(listener => listener([...chosen]));
  const api = {
    maxSeats,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    ids: () => [...chosen],
    has: id => chosen.has(id),
    get size() { return chosen.size; },
    seats: () => [...chosen].map(id => index.byId.get(id)).filter(Boolean),
    canSelect(id) {
      if (chosen.has(id)) return { ok: true };
      if (!isPubliclyAvailable(provider.statusOf(id))) return { ok: false, reason: 'unavailable' };
      if (chosen.size >= maxSeats) return { ok: false, reason: 'limit' };
      return { ok: true };
    },
    toggle(id) {
      if (chosen.has(id)) { chosen.delete(id); emit(); return { ok: true, selected: false }; }
      const check = api.canSelect(id);
      if (!check.ok) return check;
      chosen.add(id); emit(); return { ok: true, selected: true };
    },
    replace(ids) {
      chosen.clear();
      for (const id of ids) if (chosen.size < maxSeats && isPubliclyAvailable(provider.statusOf(id))) chosen.add(id);
      emit();
    },
    clear() { if (chosen.size) { chosen.clear(); emit(); } },
    /** Drops seats that stopped being available (e.g. after an inventory refresh). */
    prune() { let changed = false; for (const id of [...chosen]) if (!isPubliclyAvailable(provider.statusOf(id))) { chosen.delete(id); changed = true; } if (changed) emit(); return changed; },
  };
  return api;
}

/**
 * Suggests blocks of `count` adjacent public seats in one row. Scores favour seats near the
 * centre line and the middle rows of the tier, or the neighbourhood of `near` when given.
 */
export function suggestSeats({ provider, index, sector, tier = null, count = 2, near = null, limit = 3, exclude = new Set(), within = null }) {
  const results = [];
  const centreScore = seat => Math.hypot(sector === 'west' || sector === 'east' ? seat.x : seat.z, 0);
  for (const lane of index.lanes.values()) {
    const first = lane[0];
    if (first.sector !== sector || (tier && first.tier !== tier)) continue;
    const maxRow = first.tier === 'L' ? 16 : 11;
    for (let i = 0; i + count <= lane.length; i++) {
      const block = lane.slice(i, i + count);
      if (!block.every((seat, k) => !exclude.has(seat.id) && (!within || within.has(seat.id)) && provider.statusOf(seat.id) === SeatStatus.AVAILABLE && (k === 0 || index.adjacent(block[k - 1], seat)))) continue;
      const mid = block[Math.floor(count / 2)];
      const score = near
        ? Math.hypot(mid.x - near.x, mid.z - near.z) + Math.abs(mid.row - near.row) * 1.5
        : centreScore(mid) * 0.5 + Math.abs(mid.row - maxRow * 0.55) * 3;
      results.push({ ids: block.map(seat => seat.id), score, row: mid.row, tier: mid.tier });
    }
  }
  results.sort((a, b) => a.score - b.score);
  const picked = [];
  for (const candidate of results) {                // keep alternatives from clustering in the same row
    if (picked.some(other => other.row === candidate.row && other.tier === candidate.tier)) continue;
    picked.push(candidate);
    if (picked.length >= limit) break;
  }
  return picked;
}
