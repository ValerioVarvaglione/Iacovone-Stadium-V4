// NX-3 · Simulated authority for the demo: the deterministic demo inventory plus changes made while the page is open. It plays the part of the future server:
// the interface only talks to it through the provider contract (see inventory-sync.js), so replacing it with an API adapter touches nothing else.
import { createDemoInventoryProvider, SeatStatus } from '../../inventory.js';

export function createSimulatedInventory({ seats, latency = 120, random = Math.random } = {}) {
  const base = createDemoInventoryProvider({ seats }), overrides = new Map(), subs = new Set(); let offline = false, timer = 0;
  const wait = () => new Promise((ok, no) => setTimeout(() => offline ? no(new Error('inventory offline')) : ok(), latency));
  const statusOf = id => overrides.get(id) ?? base.statusOf(id);
  const api = {
    ...base, id: 'simulated', isDemo: true, statusOf, refresh: wait,
    async check(ids) { await wait(); return Object.fromEntries(ids.map(id => [id, statusOf(id)])); },
    subscribe: f => { subs.add(f); return () => subs.delete(f); },
    /** changes the authority. push=false: the page does not hear about it until it refreshes or revalidates (a sale made elsewhere) */
    setStatus(ids, status, { push = true } = {}) { const list = [].concat(ids); for (const id of list) overrides.set(id, status); if (push) for (const f of [...subs]) f(list.map(id => ({ id, status }))); },
    setOffline(v) { offline = !!v; },
    /** other buyers at work: every `ms` a few free seats are sold; sometimes one of `watched()` */
    startTraffic({ ms = 6000, watched = () => [] } = {}) { api.stopTraffic(); timer = setInterval(() => { const mine = watched(), out = []; if (mine.length && random() < 0.35) out.push(mine[Math.floor(random() * mine.length)]); for (let k = 0; k < 400 && out.length < 5; k++) { const id = seats[Math.floor(random() * seats.length)].id; if (statusOf(id) === SeatStatus.AVAILABLE && !out.includes(id)) out.push(id); } api.setStatus(out, SeatStatus.SOLD); }, ms); },
    stopTraffic() { clearInterval(timer); timer = 0; },
  };
  return api;
}
