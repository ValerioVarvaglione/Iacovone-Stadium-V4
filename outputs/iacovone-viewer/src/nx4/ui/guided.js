// NX-4.1 · C1 «Premium Guided»: one light panel that says what to do now, beside the stadium (under it on a phone). It can be closed at any step; every step also works from lists and flat plan.
import * as P from './parts.js';
const STEPS = [['event', 'Partita'], ['areas', 'Settore'], ['block', 'Posti'], ['cart', 'Riepilogo']], AT = { event: 0, areas: 1, stand: 1, results: 2, block: 2, seat: 2, compare: 2, cart: 3, pay: 3, done: 4 };
export const guided = { id: 'c1', name: 'Premium Guided',
  /* share of the screen of a phone where the sheet rests; never taller than its content */
  rest: { event: 0.62, areas: 0.40, stand: 0.36, block: 0.45, seat: 0.46, results: 0.62, compare: 0.82, cart: 0.84, pay: 0.84, done: 0.84 }, side: () => true,
  panel(a) { const V = { event: P.eventView, areas: P.areasView, stand: P.standView, block: P.blockView, seat: P.seatView, compare: P.compareView, results: P.resultsView, cart: P.cartView, pay: P.payView, done: P.doneView }, v = a.S.v, at = AT[v]; return `<ol class="steps" aria-label="Passaggi">${STEPS.map(([k, t], i) => `<li class="${i === at ? 'now' : i < at ? 'past' : ''}" ${i === at ? 'aria-current="step"' : ''}>${i < at && v !== 'done' && !a.sheet ? `<button data-do="step" data-a="${k}" data-k="st-${k}">${t}</button>` : `<span>${t}</span>`}</li>`).join('')}</ol><div class="view v-${v}">${a.notice()}${(V[v] ?? P.areasView)(a)}</div>`; } };
