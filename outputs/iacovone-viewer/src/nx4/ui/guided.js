// NX-4 · UI B «Guidata»: one panel that says what to do now, the stadium beside it (above it on a phone). Every step also works from lists and flat plan, so the panel alone is enough.
import * as P from './parts.js'; import { icon, esc } from './dom.js'; import { stadiumPlan } from './plan.js';
const STEPS = [['event', 'Partita'], ['areas', 'Settore'], ['block', 'Posti'], ['seat', 'Vista'], ['cart', 'Riepilogo']], AT = { event: 0, areas: 1, stand: 1, results: 2, block: 2, seat: 3, compare: 3, cart: 4, pay: 4, done: 4 };
export const guided = { id: 'b', name: 'Guidata', planInPanel: true,
  snap: { event: 'mid', areas: 'mid', stand: 'mid', block: 'mid', results: 'mid', seat: 'mid', compare: 'full', cart: 'full', pay: 'full', done: 'full' },
  panel(a) { const V = { event: P.eventView, areas: P.areasView, stand: P.standView, block: P.blockView, seat: P.seatView, compare: P.compareView, results: P.resultsView, cart: P.cartView, pay: P.payView, done: P.doneView }, v = a.S.v, at = AT[v]; return `<ol class="steps" aria-label="Passaggi">${STEPS.map(([k, t], i) => { const can = i < at && v !== 'done'; return `<li class="${i === at ? 'now' : i < at ? 'past' : ''}" ${i === at ? 'aria-current="step"' : ''}>${can ? `<button data-do="step" data-a="${k}" data-k="st-${k}">${t}</button>` : `<span>${t}</span>`}</li>`; }).join('')}</ol><div class="view v-${v}">${a.notice()}${(V[v] ?? P.areasView)(a)}</div>`; },
  pins: () => '',
  flat(a) { const { v, sector, tier, block } = a.S; return stadiumPlan(a, v === 'stand' || v === 'block' ? { level: 'blocks', sector, tier, block } : v === 'seat' ? { level: 'blocks', sector: a.m.sector[a.S.seat], tier: a.m.tier[a.S.seat], marks: [a.S.seat] } : { marks: a.cart.seats, idle: v === 'event' }); } };
void icon; void esc;
