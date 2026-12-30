// NX-3 · Storage that never throws. Reading the `localStorage` property itself can throw (cookies blocked, sandboxed frame), setItem can throw (quota, private mode).
// When storage is not usable the values live in memory for this visit, so the callers need no special case. `persistent` tells whether they survive a reload.
export function safeStorage(getStorage = () => globalThis.localStorage) {
  const memory = new Map(); let backing = null;
  try { backing = getStorage() ?? null; if (backing && typeof backing.getItem !== 'function') backing = null; } catch { backing = null; }
  return {
    get persistent() { return backing != null; },
    get(key) { if (memory.has(key)) return memory.get(key); try { return backing?.getItem(key) ?? null; } catch { return null; } },
    set(key, value) { try { if (!backing) throw new Error('no storage'); backing.setItem(key, value); memory.delete(key); return true; } catch { memory.set(key, value); return false; } },
    remove(key) { memory.delete(key); try { backing?.removeItem?.(key); } catch { /* nothing to remove */ } },
  };
}
