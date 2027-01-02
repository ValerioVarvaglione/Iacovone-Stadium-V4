// NX-4.5 · What a person was looking at, kept in the history entry of the browser (history.state), so a reload and the back and forward buttons find it again. The address alone stays a link to ONE seat: who receives it has no entry, hence no proposal.
// Only seat names are kept, never prices, totals or availability: those are always read again. Whatever comes back is checked; anything odd is left out. Nothing here holds or books a seat.
import { MAX_SEATS } from './cart.js';
const FROM = ['find', 'compare', 'cart'];
/** @param s { count, group, from, results: { list, alt }, pick, block, compare } seats as indexes. @returns plain object, or null when there is nothing worth keeping */
export function pack(s, m) {
  const ids = L => L.map(i => m.ids[i]), o = { v: 1 };
  if (s.count !== 2) o.n = s.count; if (s.group?.length > 1) o.g = ids(s.group); if (s.from) o.f = s.from; if (s.compare?.length) o.c = ids(s.compare);
  if (s.results) { o.r = s.results.list.map(r => ids(r.seats)); o.a = s.results.alt.map(x => [x.label, ids(x.result.seats)]); if (s.pick) o.p = s.pick; if (s.block != null) o.b = s.block; }
  return Object.keys(o).length > 1 ? o : null;
}
/** seats that exist, each once, between `min` and `max`: otherwise null */
const seats = (L, m, min = 1, max = MAX_SEATS) => { if (!Array.isArray(L) || L.length < min || L.length > max || new Set(L).size !== L.length) return null; const r = L.map(k => m.byId.get(k)); return r.every(i => i !== undefined && m.place[i] >= 0) ? r : null; };
const whole = (v, lo, hi, d) => (Number.isInteger(v) && v >= lo && v <= hi ? v : d);
export function unpack(o, m) {
  if (!o || typeof o !== 'object' || o.v !== 1) return null;
  const list = (Array.isArray(o.r) ? o.r : []).slice(0, 3).map(L => seats(L, m)).filter(Boolean).map(s => ({ seats: s })), alt = (Array.isArray(o.a) ? o.a : []).slice(0, 3).map(x => [x?.[0], seats(x?.[1], m)]).filter(([t, s]) => typeof t === 'string' && s).map(([t, s]) => ({ label: t.slice(0, 80), result: { seats: s } })), some = list.length + alt.length > 0;
  return { count: whole(o.n, 1, MAX_SEATS, 2), group: seats(o.g, m, 2), from: FROM.includes(o.f) ? o.f : null, compare: seats(o.c, m, 1, 3) ?? [], results: some ? { list, alt: list.length ? [] : alt } : null, pick: some ? whole(o.p, 0, (list.length || alt.length) - 1, 0) : 0, block: whole(o.b, 0, m.blocks.length - 1, null) };
}
/** a proposal is one only while every seat of it can still be bought together and none is already in the summary */
export const groupStands = (g, seat, status, has) => !!g && g.length > 1 && g.includes(seat) && g.every(i => !has(i) && (!status || status[i] === 0));
/** proposals made before a reload, without those that somebody else has broken meanwhile. null = none left */
export const stillOffered = (R, status) => { const ok = s => s.every(i => status[i] === 0), list = R.list.filter(r => ok(r.seats)), alt = R.alt.filter(x => ok(x.result.seats)); return list.length + alt.length ? { ...R, list, alt } : null; };
