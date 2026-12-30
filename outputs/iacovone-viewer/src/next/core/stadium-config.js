// NX · Venue configuration. The engine consumes ONLY this object (+ a seat list): no venue constant lives in render/, camera/ or ui/.
// Another stadium = another config + seats + model; the ticketing logic (store, selection, picking, camera states, UI) is unchanged.
import { createSeatLayout } from '../../seat-layout.js';
import { SeatStatus } from '../../inventory.js';
import { createSimulatedInventory } from './simulated-inventory.js';
import { SECTOR_LABEL, TIER_LABEL } from '../../seat-map-model.js';
import { Status } from './seat-store.js';

const PRICE = { L: { west: 55, east: 38, north: 28, south: 24 }, U: { west: 40, east: 30, north: 22, south: 18 } };      // demo prices (EUR), no commercial meaning
export const IACOVONE = {
  id: 'iacovone', name: 'Stadio Erasmo Iacovone', city: 'Taranto', disclaimer: 'Concept visivo non ufficiale',
  credits: { text: '© OpenStreetMap (ODbL)', url: 'https://www.openstreetmap.org/copyright' },   // surroundings come from OSM data
  event: { id: 'demo-2026', title: 'Anteprima biglietti', subtitle: 'Evento dimostrativo' },
  axes: 'north=+x east=+z',                                                // documented, never inverted
  sectors: ['west', 'east', 'north', 'south'], tiers: ['L', 'U'], sectorLabel: SECTOR_LABEL, tierLabel: TIER_LABEL,
  model: { url: 'v10/r3-all-web.glb', parts: ['nx2/nx-core.glb', 'nx2/nx-truss.glb', 'nx2/nx-urban.glb'], partsNx1: ['nx/nx-core.glb', 'nx/nx-truss.glb', 'nx/nx-urban.glb'], note: 'R3 geometry, unchanged; parts = same nodes split semantically (scripts/next/glb-split-experiment.mjs)' },
  maxSeats: 6, currency: 'EUR',
  price: (sector, tier, row) => Math.round(PRICE[tier][sector] + (tier === 'L' ? (16 - row) * 0.4 : (11 - row) * 0.3)),
  seats: () => createSeatLayout(),                                           // 15,512 seats, ids unchanged
  statusProvider: seats => createSimulatedInventory({ seats }),
};
/** provider words → store codes */
export const STATUS_FROM_PROVIDER = { [SeatStatus.AVAILABLE]: Status.AVAILABLE, [SeatStatus.SOLD]: Status.SOLD, [SeatStatus.SUBSCRIBER_RESERVED]: Status.RESERVED, [SeatStatus.BLOCKED]: Status.BLOCKED, [SeatStatus.HELD]: Status.HELD };
/** start-up only: copies a provider's statuses and the config prices into the store arrays (single pass) */
export function applyInventory(store, config, provider) {
  for (let i = 0; i < store.count; i++) { store.status[i] = STATUS_FROM_PROVIDER[provider.statusOf(store.ids[i])] ?? Status.BLOCKED; store.price[i] = config.price(store.sectorName(i), store.tierName(i), store.row[i]); }
}
