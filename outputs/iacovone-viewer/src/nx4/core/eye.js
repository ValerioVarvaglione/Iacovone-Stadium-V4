// NX-4 · Where the eyes of a seated person are and where they look by default. The page (stage) and the measure of the view (scripts/nx4/views.mjs) use the same two functions, so what is measured is what is shown. The eye is never moved to avoid an obstacle.
export const EYE_HEIGHT = 1.2;                                                       // metres above the step the seat stands on: seated adult, ESTIMATED
export const eyeOf = (m, i) => [m.x[i], m.y[i] + EYE_HEIGHT, m.z[i]];
/** natural gaze: towards the pitch, a little turned to its centre */
export const aimOf = (m, i) => { const x = m.x[i], z = m.z[i], ew = m.sector[i] < 2; return ew ? [Math.max(-34, Math.min(34, x * 0.55)), 0.5, z * 0.05] : [x * 0.12, 0.5, Math.max(-20, Math.min(20, z * 0.45))]; };
export const SEAT_FOV = { land: 62, port: 80 };
