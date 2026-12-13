// NX · SelectionStore — chosen seats (by dense index), independent from rendering. Order = order of choice. Persisted per (venue, event) in localStorage.
import { Status } from './seat-store.js';
export function createSelectionStore(store, { max = 6, storageKey = null, storage = globalThis.localStorage } = {}) {
  const chosen = []; const set = new Set(); const subs = new Set();
  const emit = (change) => { for (const f of subs) f(chosen.slice(), change); if (storageKey && storage) { try { storage.setItem(storageKey, JSON.stringify(chosen.map(i => store.ids[i]))); } catch { /* private mode / quota */ } } };
  const api = {
    max, subscribe: f => { subs.add(f); return () => subs.delete(f); },
    list: () => chosen.slice(), has: i => set.has(i), get size() { return chosen.length; },
    can(i) { if (set.has(i)) return { ok: true }; if (store.status[i] !== Status.AVAILABLE) return { ok: false, reason: 'unavailable' }; if (chosen.length >= max) return { ok: false, reason: 'limit' }; return { ok: true }; },
    toggle(i) { if (set.has(i)) { chosen.splice(chosen.indexOf(i), 1); set.delete(i); emit({ type: 'remove', index: i }); return { ok: true, selected: false }; }
      const c = api.can(i); if (!c.ok) return c; chosen.push(i); set.add(i); emit({ type: 'add', index: i }); return { ok: true, selected: true }; },
    /** adds as many of `indexes` as allowed (adjacent block selection); returns how many were added */
    addMany(indexes) { let n = 0; const added = []; for (const i of indexes) { if (set.has(i)) continue; if (!api.can(i).ok) continue; chosen.push(i); set.add(i); added.push(i); n++; } if (n) emit({ type: 'addMany', indexes: added }); return n; },
    remove(i) { if (!set.has(i)) return false; chosen.splice(chosen.indexOf(i), 1); set.delete(i); emit({ type: 'remove', index: i }); return true; },
    clear() { if (!chosen.length) return; const old = chosen.slice(); chosen.length = 0; set.clear(); emit({ type: 'clear', indexes: old }); },
    /** drops seats that stopped being available (inventory refresh) */
    prune() { const drop = chosen.filter(i => store.status[i] !== Status.AVAILABLE); for (const i of drop) { chosen.splice(chosen.indexOf(i), 1); set.delete(i); } if (drop.length) emit({ type: 'prune', indexes: drop }); return drop.length; },
    restore() { if (!storageKey || !storage) return 0; let ids = []; try { ids = JSON.parse(storage.getItem(storageKey) ?? '[]'); } catch { ids = []; } let n = 0; for (const id of ids) { const i = store.indexOf(id); if (i >= 0 && !set.has(i) && api.can(i).ok) { chosen.push(i); set.add(i); n++; } } if (n) emit({ type: 'restore', indexes: chosen.slice() }); return n; },
    total: () => chosen.reduce((t, i) => t + store.price[i], 0),
  };
  return api;
}
