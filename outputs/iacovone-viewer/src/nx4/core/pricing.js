// NX-4 · Demo prices: same table as NX-2 (src/next/core/stadium-config.js), times the factor of the event. Whole euros. No commercial meaning.
import { IACOVONE } from '../../next/core/stadium-config.js';
export const FEE = 1.5;                                                              // euro per ticket, DEMO, always shown on its own line
const S = ['west', 'east', 'north', 'south'], T = ['L', 'U'];
export const priceOf = (m, i, event) => Math.max(1, Math.round(IACOVONE.price(S[m.sector[i]], T[m.tier[i]], m.row[i] - 1) * event.factor));
/** what one person really pays. Since NX-4.1 every price on the screen is this one; the two parts are listed only in the summary */
export const full = v => v + FEE;
export const euro = v => (Number.isInteger(v) ? `${v}\u00a0€` : `${v.toFixed(2).replace('.', ',')}\u00a0€`);
export const totals = prices => { const sub = prices.reduce((a, b) => a + b, 0), fees = FEE * prices.length; return { count: prices.length, sub, fees, total: sub + fees }; };
