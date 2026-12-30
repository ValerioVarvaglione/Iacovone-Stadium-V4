// NX-3.2 · Layer 3 of 4: WHERE a physical seat stands in the corrected bowl. The four layers never mix:
//   1 inventory   src/seat-layout.js + core/stadium-config.js — ids, sectors, prices, status of the 15,512 seats. Unchanged, never written here.
//   2 architecture src/lab/stadium-real.js — steps, openings, roof. Knows nothing about seats on sale.
//   3 placement   this file — physical places on those steps. Names start with PLACE-: they are positions, not products.
//   4 mapping     src/lab/seat-mapping.js — which place an inventory seat would take. A proposal, reversible, never saved.
import { EXACT as Math } from '../exact.js';
import { REAL, ring, OPENINGS } from './stadium-real.js';
const { LV, UV, hasUpper, VIP, along, near, stations: N, lerp } = OPENINGS;

/** @param pitch metres between two seats: 0.50 is a hypothesis, no published source gives it */
export function placedSeats({ pitch: P = REAL.seatPitch } = {}) {
  const out = []; const SECT = { E: 'east', W: 'west', N: 'north', S: 'south', NE: 'north', NW: 'north', SE: 'south', SW: 'south' };
  for (const [tier, T] of [['L', REAL.lower], ['U', REAL.upper]]) for (let r = 0; r < T.rows; r++) {
    const d = T.front - T.depth * (r + 0.62), y = T.y0 + T.rise * r, R = ring(d), n = R.length, count = {}; let carry = P / 2;
    for (let i = 0; i < n; i++) { const a = R[i], b = R[(i + 1) % n], side = a[2], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-4) continue; let t = carry;
      for (; t < l; t += P) { const x = lerp(a[0], b[0], t / l), z = lerp(a[1], b[1], t / l), s = along(side, x, z), v = tier === 'L' ? REAL : null;
        const vx = tier === 'L' ? (side === 'E' || side === 'W' ? v.lowerVomX : v.lowerVomZ) : (side === 'E' || side === 'W' ? REAL.stairsX : REAL.stairsZ), hw = tier === 'L' ? 2.75 : 3.1, straight = side.length === 1;
        if (straight && vx.some(c => Math.abs(Math.abs(s - c) - hw - 0.6) < 0.6)) continue;                                                          // aisles on both sides of each opening (D01, photo B16)
        if (straight && r < (tier === 'L' ? LV : UV) && near(vx, s, hw + 0.1)) continue;
        if (!straight) { const m = side === 'NE' || side === 'SE' ? N.east : N.west, k = [...R.slice(0, i)].reverse().findIndex(q => q[2] !== side), at = (k < 0 ? i : k) / m; if (Math.abs(at - 0.5) < 0.6 / Math.max(3, l * m)) continue; }
        if (tier === 'U' && (!hasUpper(side, x, z) || (side === 'W' && Math.abs(x) < 14))) continue;
        if (tier === 'L' && VIP(side, x) && (r > 7 || Math.abs(Math.abs(x) - 18.8) < 0.7)) continue;
        const nx = b[1] - a[1], nz = -(b[0] - a[0]), yaw = Math.atan2(-nx * inward(x, z, nx, nz), -nz * inward(x, z, nx, nz)); const sector = SECT[side], key = sector; count[key] = (count[key] ?? 0) + 1;
        out.push({ id: `PLACE-${tier}-${side}-${r + 1}-${count[key]}`, x, y: y + 0.12, z, floorY: y, yaw, sector, tier, row: r, index: count[key], side, vip: tier === 'L' && VIP(side, x) }); }
      carry = t - l; } }
  return out; }
const inward = (x, z, nx, nz) => (x * nx + z * nz > 0 ? -1 : 1);

