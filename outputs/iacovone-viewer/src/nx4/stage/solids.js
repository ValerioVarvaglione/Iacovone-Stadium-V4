// NX-4 · Solids of the stadium for the camera, from the same measures as the model. Apart, so that the offline camera search does not need its own result.
import { REAL } from '../../lab/stadium-real.js';
/** ── solids the camera must not cross: roof ring and stands, as height ranges at a point of the plan ── */
const HX = REAL.halfX, HZ = REAL.halfZ, LIP = REAL.lip.d;
export const depthAt = (x, z) => Math.min(HX - Math.abs(x), HZ - Math.abs(z), (HX + HZ - 4 - Math.abs(x) - Math.abs(z)) * 0.7071);   // metres from the outer line towards the pitch; corners are cut
export function solidAt(x, z) { const d = depthAt(x, z); if (d < -4.6) return null; if (d < 0) return [[6, 20.6]]; const roof = d < LIP ? [20 + (24.9 - 20) * Math.min(1, d / LIP) - 1.0, 20.4 + (25.4 - 20) * Math.min(1, d / LIP)] : null, L = REAL.lower, U = REAL.upper; let floor = 0; if (d < L.front) floor = L.y0 + L.rise * Math.min(L.rows - 1, Math.max(0, (L.front - d) / L.depth)); const deck = d < U.front + 1.6 ? [8.6, U.y0 + U.rise * Math.min(U.rows - 1, Math.max(0, (U.front - d) / U.depth))] : null; return [roof, [-5, floor], deck].filter(Boolean); }
export const blocked = (p, pad = 0.4) => { const s = solidAt(p.x, p.z); if (!s) return p.y < 1.4; return s.some(([a, b]) => p.y > a - pad && p.y < b + pad) || p.y < 0.6; };
