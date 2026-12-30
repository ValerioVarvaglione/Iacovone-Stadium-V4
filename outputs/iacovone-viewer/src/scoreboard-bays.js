/* R3 — upper-ring seats that physically intersect the two scoreboards (reference footage 13 and photo 8: the two end bays of the east stand are open, WITHOUT an upper ring, and carry a screen).
   The seat ids are never removed or renamed: the demo inventory marks them BLOCKED («Non vendibile», the NON_SELLABLE of the brief) with the reason below.
   Geometry (three coordinates) mirrors outputs/v10-experiment/stages/stage22_scoreboard_v10.py: centres x = ±78 m, display plane z = 62 m, facing the pitch centre, 15 m wide + frame + the steel lattice behind
   (posts at ±(7.5 + 0.9) m, 0.35 m cabinet + 0.25 m behind), bottom edge 10.7 m, height 8.44 m. All dimensions ESTIMATED (docs/v10/r3/TABELLONE_EVIDENZA.md): change them together with the stage. */
import { EXACT as Math } from './exact.js';
export const SCOREBOARD_BAYS = Object.freeze({ SE: { x: -78, z: 62 }, NE: { x: 78, z: 62 } });
export const SCOREBOARD_VOLUME = Object.freeze({ halfWidth: 8.7, behind: 1.3, front: 0.6, bottom: 10.4, top: 19.2, seatEye: 0.9 });
export const NON_SELLABLE_REASON = 'Posto nel vano del tabellone: nella realtà questa sezione dell’anello superiore non esiste (reference 13 e foto 8).';

/** @returns Map<seatId, boardTag> of the seats whose body falls inside a scoreboard volume */
export function scoreboardBaySeats(seats, { bays = SCOREBOARD_BAYS, volume = SCOREBOARD_VOLUME } = {}) {
  const out = new Map();
  for (const [tag, { x: cx, z: cz }] of Object.entries(bays)) {
    const d = Math.hypot(cx, cz), nx = -cx / d, nz = -cz / d, tx = -nz, tz = nx;       // normal towards the pitch centre, tangent along the board
    for (const seat of seats) {
      if (seat.tier !== 'U') continue;
      const dx = seat.x - cx, dz = seat.z - cz, u = dx * tx + dz * tz, w = dx * nx + dz * nz;
      if (Math.abs(u) <= volume.halfWidth && w >= -volume.behind && w <= volume.front && seat.y + volume.seatEye >= volume.bottom && seat.y <= volume.top) out.set(seat.id, tag);
    }
  }
  return out;
}
