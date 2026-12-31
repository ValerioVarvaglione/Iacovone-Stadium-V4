// NX-4 · Cart: one per event, kept in the browser. It never throws: broken or missing storage gives an empty cart that lives in memory (`persistent` = false tells the page to say so).
// Shape on disk: { v: 1, event, carts: { [eventId]: { seats: [seatId], until, extended } } }. Prices are never stored: they are read again from the price list.
import { safeStorage } from '../../next/core/safe-storage.js';
import { HOLD_MS, HOLD_MAX_EXTENSIONS } from './demo-provider.js';
import { eventById } from './events.js';
export const CART_KEY = 'iacovone-nx431-cart', MAX_SEATS = 6;

export function createCart({ model: m, provider, storage = safeStorage(), now = () => Date.now() }) {
  const subs = new Set(); let event = null, carts = {};
  const read = () => { carts = {}; event = null; try { const v = JSON.parse(storage.get(CART_KEY) ?? 'null'); if (!v || v.v !== 1 || typeof v.carts !== 'object' || !v.carts) return; if (eventById(v.event)) event = v.event; for (const [id, c] of Object.entries(v.carts)) { if (!eventById(id) || !Array.isArray(c?.seats)) continue; const seats = [...new Set(c.seats)].map(k => m.byId.get(k)).filter(i => i !== undefined && m.place[i] >= 0).slice(0, MAX_SEATS); if (seats.length) carts[id] = { seats, until: Number.isFinite(c.until) ? Math.min(c.until, now() + HOLD_MS) : now() + HOLD_MS, extended: c.extended | 0 }; } } catch { carts = {}; } };
  const save = () => storage.set(CART_KEY, JSON.stringify({ v: 1, event, carts: Object.fromEntries(Object.entries(carts).map(([id, c]) => [id, { seats: c.seats.map(i => m.ids[i]), until: c.until, extended: c.extended }])) }));
  const emit = why => { for (const f of [...subs]) f(why); }, cur = () => carts[event] ?? null, put = c => { if (c.seats.length) carts[event] = c; else delete carts[event]; save(); };
  read();
  const api = {
    get event() { return event; }, get seats() { return cur()?.seats ?? []; }, get until() { return cur()?.until ?? 0; }, get left() { return cur() ? Math.max(0, cur().until - now()) : 0; }, get canExtend() { return !!cur() && cur().extended < HOLD_MAX_EXTENSIONS; }, get persistent() { return storage.persistent; }, has: i => !!cur()?.seats.includes(i), countFor: id => carts[id]?.seats.length ?? 0,
    setEvent(id) { if (id === event) return; event = eventById(id) ? id : null; save(); emit({ type: 'event' }); },
    /** adds after the provider said yes. @returns {ok, lost?, full?, offline?} */
    async add(list) { const c = cur() ?? { seats: [], until: 0, extended: 0 }, fresh = list.filter(i => !c.seats.includes(i)); if (!fresh.length) return { ok: true, added: [] }; if (c.seats.length + fresh.length > MAX_SEATS) return { ok: false, full: true }; const at = event; let r; try { r = await provider.hold(at, fresh); } catch { return { ok: false, offline: true }; } if (!r.ok) return r; if (at !== event) { provider.release(at, fresh); return { ok: false, changed: true }; } const k = cur() ?? { seats: [], until: 0, extended: 0 }; put({ ...k, seats: [...k.seats, ...fresh.filter(i => !k.seats.includes(i))].slice(0, MAX_SEATS), until: k.seats.length ? k.until : r.until }); emit({ type: 'add', seats: fresh }); return { ok: true, added: fresh }; },
    remove(list) { const c = cur(); if (!c) return; const gone = [].concat(list).filter(i => c.seats.includes(i)); if (!gone.length) return; provider.release(event, gone); put({ ...c, seats: c.seats.filter(i => !gone.includes(i)) }); emit({ type: 'remove', seats: gone }); },
    clear() { api.remove([...api.seats]); },
    async extend() { const c = cur(); if (!c || !api.canExtend) return false; let r; try { r = await provider.hold(event, c.seats); } catch { return false; } if (!r.ok) { api.lost(r.lost); return false; } put({ ...cur(), until: r.until, extended: c.extended + 1 }); emit({ type: 'extend' }); return true; },
    /** called by the clock of the page */
    tick() { const c = cur(); if (!c || now() < c.until) return false; const seats = c.seats; provider.release(event, seats); put({ ...c, seats: [] }); emit({ type: 'expired', seats }); return true; },
    /** simulation: time runs out now */
    expire() { const c = cur(); if (c) { put({ ...c, until: now() }); api.tick(); } },
    /** seats somebody else took meanwhile */
    lost(list) { const c = cur(), gone = list.filter(i => c?.seats.includes(i)); if (!gone.length) return []; put({ ...c, seats: c.seats.filter(i => !gone.includes(i)) }); emit({ type: 'lost', seats: gone }); return gone; },
    /** after a reload, or before the demo checkout: is everything still free? */
    async revalidate() { if (api.tick()) return { ok: false, expired: true }; const c = cur(); if (!c) return { ok: true, lost: [] }; let s; const at = event, list = [...c.seats]; try { s = await provider.check(at, list); } catch { return { ok: false, offline: true }; } if (at !== event) return { ok: false, changed: true }; const lost = api.lost(list.filter((_, k) => s[k] !== 0)); return { ok: !lost.length, lost }; },
    done() { const c = cur(); if (c) { put({ ...c, seats: [] }); emit({ type: 'done' }); } },
    /** another tab changed the cart */
    sync(key) { if (key !== CART_KEY && key !== null) return; const e = event; read(); event = e ?? event; emit({ type: 'sync' }); },
    subscribe(f) { subs.add(f); return () => subs.delete(f); } };
  return api;
}
