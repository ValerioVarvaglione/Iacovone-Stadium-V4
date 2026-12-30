// NX-4 · How good the view of a seat is: a GEOMETRIC ESTIMATE from the 3D model, never a certificate. Obstacles come from public/nx4/views.bin (rays traced in advance on the real geometry of variant E: scripts/nx4/views.mjs), 6 bytes per seat:
//   0 share of the pitch hidden, half percent · 1 share of the view taken by something near, half percent · 2 what hides it · 3 visible share of the north goal (x > 0) · 4 of the south goal · 5 height of what stands in front, reserved
import { EXACT as Math } from '../../exact.js';
export const BLOCKERS = ['', 'dal parapetto', 'da un sostegno della copertura', 'dall’anello superiore', 'da una scala o un accesso', 'dal tabellone', 'dalle panchine o dal tunnel', 'da una struttura', 'dalla porta'];
export const BYTES = 6;
const clamp = v => Math.max(0, Math.min(1, v));
export function readView(bytes, i) { if (!bytes) return null; const o = i * BYTES; return { hidden: bytes[o] / 200, cover: bytes[o + 1] / 200, by: BLOCKERS[bytes[o + 2]] ?? '', goalN: bytes[o + 3] / 255, goalS: bytes[o + 4] / 255 }; }
/** @returns {score 0–100, distance to the nearest touch line, height, side: 0 centre … 1 end, grade 0–3} */
export function rate(m, i, bytes = null) {
  const x = m.x[i], y = m.y[i] + 1.2, z = m.z[i], ew = m.sector[i] < 2, v = readView(bytes, i), dist = Math.hypot(Math.max(0, Math.abs(x) - 52.5), Math.max(0, Math.abs(z) - 34)), centre = Math.hypot(x, z), side = ew ? clamp(Math.abs(x) / 60) : clamp(Math.abs(z) / 42);
  const rise = Math.atan2(y, Math.max(1, dist)) * 57.3, high = clamp(rise / 22) * (1 - 0.35 * clamp((rise - 34) / 20)), near = 1 - clamp((centre - 38) / 75), broad = ew ? 1 - 0.55 * side * side : 0.52 - 0.14 * side, free = v ? 1 - clamp(v.hidden * 2.2) - 0.35 * clamp(v.cover * 1.2) : 1;
  const score = Math.round(100 * clamp((0.44 * broad + 0.24 * high + 0.32 * near) * clamp(free) + 0.08)); const partial = !!v && (v.hidden >= 0.1 || v.cover >= 0.25); return { score, dist, centre, height: y, side, view: v, partial, grade: v && (v.hidden >= 0.1 || v.cover >= 0.25) ? 0 : score >= 78 ? 3 : score >= 62 ? 2 : 1 };
}
export const GRADE = ['Visuale parziale', 'Visuale discreta', 'Visuale buona', 'Visuale ottima'];
/** plain words for a person: what you see and what is in the way */
export function describe(m, i, bytes) { const r = rate(m, i, bytes), v = r.view, pc = v ? Math.round(v.hidden * 100) : 0, notes = []; if (v) { if (pc >= 3) notes.push(`Circa il ${pc}% del campo è coperto ${v.by}`); if (pc < 3 && v.cover >= 0.12) notes.push(`Una struttura vicina occupa parte della vista, il campo resta visibile`); for (const [k, n] of [['goalN', 'nord'], ['goalS', 'sud']]) if (v[k] < 0.6) notes.push(v[k] < 0.1 ? `La porta ${n} non si vede` : `La porta ${n} si vede in parte`); if (!notes.length) notes.push('Campo e porte visibili per intero'); } return { ...r, notes, label: GRADE[r.grade], metres: Math.round(r.dist) }; }
