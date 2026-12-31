// NX-4.3.1 · Quality decides by itself. Pure arithmetic, no browser: the stage tells it how long each moving frame took and how many pictures the graphics card still has to finish, it answers with one rung of a ladder. Tested with invented sequences in test/nx4/pace.test.js
/** from the best to the lightest. First a few pixels, then the far surroundings, then pixels again: the stadium is the last thing to pay. scale = side of the picture while something moves, env = how much of far trees and houses is drawn */
export const LADDER = [{ scale: 1, env: 0 }, { scale: 0.86, env: 0 }, { scale: 0.86, env: 1 }, { scale: 0.74, env: 1 }, { scale: 0.74, env: 2 }, { scale: 0.6, env: 2 }];
export const ENV = [1, 0.55, 0.3], MOVING = 140, SHARP = 340, FINE = 900;
/** the name of the graphics card is a first guess only: measures correct it. 'light' = drawn by the processor, 1 = an old integrated card starts one rung lower */
export const guess = name => (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name) ? 'light' : /intel.*\bu?hd graphics (?:[1-6]\d\d|\d{4})?\b|mali-t|mali-g(?:31|5\d)\b|adreno \(tm\) [2-5]\d\d\b|powervr/i.test(name) ? 1 : 0);
export function createPace({ target = 19, start = 0, fine = false } = {}) {
  let step = start, late = 0, calm = 0, changed = -1e9, rose = -1e9, wait = 4000, skip = 0;
  const go = (k, t) => { step = k; late = calm = 0; changed = t; skip = 6; /* the first frames after a change of size are never typical */ };
  return { get step() { return step; }, get scale() { return LADDER[step].scale; }, get env() { return LADDER[step].env; },
    /** one moving frame. waiting = pictures ordered and not ready at the next beat. A slow beat with an idle card is a screen that runs at 30 (saving energy) or a busy processor: fewer pixels would not help there, so they stay. True when the rung changed */
    frame(t, dt, waiting) {
      if (dt > 200 || dt <= 0) return false; if (skip > 0) { skip--; return false; }
      if (dt > target && waiting > 0) { late += dt > target * 2 ? 2 : 1; calm = 0; } else { late = Math.max(0, late - 0.34); calm = waiting ? 0 : calm + 1; }
      if (late > 7 && step < LADDER.length - 1) { /* it was raised a moment ago and did not hold: try again much later */ if (t - rose < 6000) wait = Math.min(600000, wait * 3); go(step + 1, t); return true; }
      /* back up only after two seconds of movement without one late picture, never across a change of the surroundings: what left does not pop in again */
      if (calm > 120 && step > 0 && t - changed > wait && LADDER[step - 1].env === LADDER[step].env) { go(step - 1, t); rose = t; return true; } return false; },
    /** how sharp the picture has to be `still` milliseconds after the last movement: half way first, then full, then every pixel of the screen if the card has power to spare */
    rest(still) { const s = LADDER[step].scale; if (still < MOVING) return s; if (still < SHARP && s < 0.8) return (1 + s) / 2; return fine && step === 0 && still > FINE ? 'fine' : 1; } };
}
