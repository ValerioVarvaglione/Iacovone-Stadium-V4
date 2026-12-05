/* V9 adaptive quality (AUTO profile). Pure logic, no three.js, unit-tested (test/v9-adaptive.test.js).
   The scene owns the effects (pixel ratio, shadows, seat detail); this module only decides WHEN and WHAT to change.

   Rules (all with hysteresis, so nothing oscillates):
   - a decision needs a full window of frame intervals measured since the last change (WINDOW frames) and never happens while the camera is flying or the tab is hidden
   - BAD window  (P95 > BAD_P95 ms)  -> first lower the pixel ratio by one step, once it is at the floor lower the profile one level
   - GOOD window (P95 < GOOD_P95 ms) -> after GOOD_WINDOWS consecutive good windows and COOLDOWN_MS since the last change, raise the pixel ratio, then the profile
   - a profile we just left is blocked for BLOCK_MS (doubled after every repeat, permanent after MAX_REPEATS) so a heavy view cannot make it bounce between two levels
   - never above `ceiling` (AUTO tops out at HIGH; ULTRA is a manual choice) and never below LOW
   - manual quality choice (?quality=LOW|MEDIUM|HIGH|ULTRA) never reaches this module */
export const PROFILES = ['LOW', 'MEDIUM', 'HIGH', 'ULTRA'];
export const DPR_CAP = { LOW: 1, MEDIUM: 1.5, HIGH: 2, ULTRA: 2.5 };
export const RULES = { WINDOW: 90, BAD_P95: 30, GOOD_P95: 15, GOOD_WINDOWS: 2, COOLDOWN_MS: 8000, BLOCK_MS: 60000, MAX_REPEATS: 3, DPR_STEP: 0.25, DPR_FLOOR: 1 };

/** Starting profile from what the browser tells us: modest hardware and phones start lower; nothing starts above MEDIUM (the governor may raise it). */
export function initialProfile({ deviceMemory = 8, hardwareConcurrency = 8, coarsePointer = false, shortSide = 900 } = {}) {
  if (deviceMemory <= 4 || hardwareConcurrency <= 4) return 'LOW';
  if (coarsePointer && shortSide < 500 && deviceMemory <= 6) return 'LOW';
  return 'MEDIUM';
}

const percentile95 = list => { const xs = [...list].sort((a, b) => a - b); return xs[Math.min(xs.length - 1, Math.floor(xs.length * 0.95))]; };

export class QualityGovernor {
  constructor({ profile = 'MEDIUM', ceiling = 'HIGH', devicePixelRatio = 1, rules = {} } = {}) {
    this.rules = { ...RULES, ...rules }; this.ceiling = ceiling;
    this.profile = profile; this.dprMax = Math.min(devicePixelRatio, DPR_CAP[profile]); this.dpr = this.dprMax; this.devicePixelRatio = devicePixelRatio;
    this.window = []; this.goodStreak = 0; this.lastChange = -Infinity; this.blocked = new Map(); this.leaves = new Map(); this.log = [];
  }
  observe(interval) { if (interval > 0 && interval < 200) { this.window.push(interval); if (this.window.length > this.rules.WINDOW) this.window.shift(); } }
  get index() { return PROFILES.indexOf(this.profile); }
  isBlocked(profile, now) { const b = this.blocked.get(profile); return b === Infinity || (b !== undefined && now < b); }
  /** @returns {null | {profile, dpr, reason}}: a change the caller must apply (profile and/or pixel ratio). */
  evaluate({ now, busy = false }) {
    const r = this.rules;
    if (busy || this.window.length < r.WINDOW) return null;
    const p95 = percentile95(this.window); this.window = [];                 // a window is consumed by exactly one decision
    if (p95 > r.BAD_P95) {
      this.goodStreak = 0;
      if (this.dpr - r.DPR_STEP >= r.DPR_FLOOR - 1e-9) return this.#apply(now, { dpr: this.dpr - r.DPR_STEP }, `p95 ${p95.toFixed(1)} ms: pixel ratio down`);
      if (this.index > 0) {
        const from = this.profile, repeats = (this.leaves.get(from) ?? 0) + 1; this.leaves.set(from, repeats);
        this.blocked.set(from, repeats >= r.MAX_REPEATS ? Infinity : now + r.BLOCK_MS * 2 ** (repeats - 1));
        const next = PROFILES[this.index - 1]; return this.#apply(now, { profile: next, dpr: Math.min(this.dpr, DPR_CAP[next], this.devicePixelRatio) }, `p95 ${p95.toFixed(1)} ms at the floor: profile ${from} -> ${next}`);
      }
      return null;                                                            // already at the lowest setting: nothing left to give up
    }
    if (p95 < r.GOOD_P95) {
      this.goodStreak++;
      if (this.goodStreak < r.GOOD_WINDOWS || now - this.lastChange < r.COOLDOWN_MS) return null;
      if (this.dpr + 1e-9 < this.dprMax) return this.#apply(now, { dpr: Math.min(this.dprMax, this.dpr + r.DPR_STEP) }, `p95 ${p95.toFixed(1)} ms: pixel ratio up`);
      const next = PROFILES[this.index + 1];
      if (next && this.index < PROFILES.indexOf(this.ceiling) && !this.isBlocked(next, now)) return this.#apply(now, { profile: next }, `p95 ${p95.toFixed(1)} ms: profile ${this.profile} -> ${next}`);
      return null;
    }
    this.goodStreak = 0; return null;                                         // the grey zone between GOOD and BAD changes nothing
  }
  #apply(now, change, reason) {
    if (change.profile) { this.profile = change.profile; this.dprMax = Math.min(this.devicePixelRatio, DPR_CAP[change.profile]); }
    this.dpr = change.dpr ?? Math.min(this.dpr, this.dprMax); if (change.profile && !change.dpr) this.dpr = this.dprMax;
    this.lastChange = now; this.goodStreak = 0; this.window = [];
    const entry = { at: Math.round(now), profile: this.profile, dpr: this.dpr, reason }; this.log.push(entry); if (this.log.length > 40) this.log.shift();
    return { profile: this.profile, dpr: this.dpr, reason };
  }
}
