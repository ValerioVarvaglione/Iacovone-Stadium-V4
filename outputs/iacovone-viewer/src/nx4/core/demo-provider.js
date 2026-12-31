// NX-4 · Demo ticketing provider. Everything stays in this browser: there is NO server and a hold does not stop anybody else, `scope: 'local'` says so. A real ticketing system replaces this file and keeps the same contract:
//   { id, isDemo, scope, events, statuses(event) → Promise<Uint8Array>, subscriberCount(event), check(event, seats), hold(event, seats), extend(event, seats), release(event, seats), confirm(event, seats), subscribe(fn), traffic, dispose() }
// Layers kept apart: inventory (model) · closed areas and structural blocks · season tickets (only WHICH seats, never who) · sales of the event · temporary holds.
import { ST } from './status.js';
import { EVENTS, eventById } from './events.js';
import { safeStorage } from '../../next/core/safe-storage.js';

export const HOLD_MS = 10 * 60e3, HOLD_MAX_EXTENSIONS = 1;
export function hash(text) { let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; }
const SUBS = [0.34, 0.24, 0.30, 0.10], SOLD = [0.24, 0.24, 0.26, 0.16];              // share per stand (west, east, north, south): demonstration values
const KEY = 'iacovone-nx431-demo-sales';

/** season tickets: which seats, the same all year. No personal data exists in this demo */
export const seasonTicketSeats = (m, seed = 'nx4') => { const out = new Uint8Array(m.n); for (let i = 0; i < m.n; i++) { if (m.place[i] < 0 || m.structural[i] || m.access[i]) continue; const g = hash(`${seed}|abb|${m.sector[i]}|${m.tier[i]}|${m.row[i]}|${Math.floor(m.order[i] / 5)}`); if (g < SUBS[m.sector[i]] && hash(`${seed}|a|${m.ids[i]}`) < 0.93) out[i] = 1; } return out; };

export function createDemoProvider({ model: m, storage = safeStorage(), latency = 90, random = Math.random, now = () => Date.now() } = {}) {
  const subs = seasonTicketSeats(m), listeners = new Set(), base = new Map(), mine = new Map(); let offline = false, timer = 0, changes = {};
  try { const v = JSON.parse(storage.get(KEY) ?? '{}'); if (v && typeof v === 'object' && !Array.isArray(v)) for (const e of EVENTS) if (v[e.id] && typeof v[e.id] === 'object') changes[e.id] = Object.fromEntries(Object.entries(v[e.id]).filter(([id, s]) => m.byId.has(id) && Number.isInteger(s) && s >= 0 && s <= 4)); } catch { changes = {}; }
  const save = () => storage.set(KEY, JSON.stringify(changes)), wait = () => new Promise((ok, no) => setTimeout(() => (offline ? no(new Error('offline')) : ok()), latency));
  function build(e) { const a = new Uint8Array(m.n); for (let i = 0; i < m.n; i++) { if (m.place[i] < 0) { a[i] = ST.UNMAPPED; continue; } if (m.structural[i] || e.closed.includes(m.tier[i] ? 'U' : 'L')) { a[i] = ST.CLOSED; continue; } if (e.seasonTickets && subs[i]) { a[i] = ST.SUBSCRIBER; continue; }
      const g = hash(`${e.id}|${m.sector[i]}|${m.tier[i]}|${m.row[i]}|${Math.floor((m.order[i] + 2) / 4)}`), j = hash(`${e.id}|${m.ids[i]}`); a[i] = g < SOLD[m.sector[i]] * e.demand && j < 0.94 ? ST.SOLD : j < 0.012 ? ST.HELD : ST.FREE; } return a; }
  const table = id => { if (!base.has(id)) { const e = eventById(id); if (!e) throw new Error(`evento sconosciuto: ${id}`); const a = build(e); for (const [k, s] of Object.entries(changes[id] ?? {})) { const i = m.byId.get(k); if (a[i] === ST.FREE || a[i] === ST.HELD) a[i] = s; } base.set(id, a); } return base.get(id); };
  const holds = id => { if (!mine.has(id)) mine.set(id, new Map()); return mine.get(id); }, emit = (event, list) => { if (list.length) for (const f of [...listeners]) f({ event, seats: list }); };
  const set = (id, list, s, keep) => { const a = table(id), hit = []; for (const i of list) if (a[i] !== s) { a[i] = s; hit.push(i); if (keep) (changes[id] ??= {})[m.ids[i]] = s; } if (keep && hit.length) save(); return hit; };
  const api = { id: 'demo', isDemo: true, scope: 'local', label: 'Disponibilità dimostrativa', events: EVENTS,
    async statuses(id) { await wait(); return table(id).slice(); },
    subscriberCount: id => { const a = table(id); let k = 0; for (let i = 0; i < m.n; i++) k += a[i] === ST.SUBSCRIBER; return k; },
    async check(id, list) { await wait(); const a = table(id); return list.map(i => a[i]); },
    /** all or nothing. A seat held by this visitor stays FREE for him: the hold lives apart from the sales */
    async hold(id, list) { await wait(); const a = table(id), lost = list.filter(i => a[i] !== ST.FREE); if (lost.length) return { ok: false, lost, scope: 'local' }; const until = now() + HOLD_MS, h = holds(id); for (const i of list) h.set(i, until); return { ok: true, until, scope: 'local' }; },
    async release(id, list) { const h = holds(id); for (const i of list) h.delete(i); return { ok: true }; },
    async confirm(id, list) { await wait(); const a = table(id), lost = list.filter(i => a[i] !== ST.FREE); if (lost.length) return { ok: false, lost }; const hit = set(id, list, ST.SOLD, true); for (const i of list) holds(id).delete(i); emit(id, hit); return { ok: true, code: `DEMO-${Math.floor(random() * 46656).toString(36).toUpperCase().padStart(3, '0')}${(now() % 46656).toString(36).toUpperCase().padStart(3, '0')}` }; },
    subscribe(f) { listeners.add(f); return () => listeners.delete(f); },
    /** SIMULATION of the rest of the world */
    sellElsewhere(id, list) { const hit = set(id, list, ST.SOLD, true); emit(id, hit); return hit; },
    setOffline(v) { offline = !!v; },
    startTraffic({ event, ms = 7000, risk = () => [] }) { api.stopTraffic(); timer = setInterval(() => { const id = event(); if (!id || offline) return; const a = table(id), sold = [], back = [], held = []; for (let k = 0; k < 500 && sold.length + held.length < 4; k++) { const i = Math.floor(random() * m.n); if (a[i] !== ST.FREE || holds(id).has(i) || sold.includes(i) || held.includes(i)) continue; (random() < 0.5 ? sold : held).push(i); } for (let k = 0; k < 200 && !back.length; k++) { const i = Math.floor(random() * m.n); if (a[i] === ST.HELD) back.push(i); } sold.push(...risk()); emit(id, [...set(id, sold, ST.SOLD), ...set(id, held, ST.HELD), ...set(id, back, ST.FREE)]); }, ms); },
    stopTraffic() { clearInterval(timer); timer = 0; },
    reset() { changes = {}; save(); base.clear(); mine.clear(); },
    dispose() { api.stopTraffic(); listeners.clear(); } };
  return api;
}
