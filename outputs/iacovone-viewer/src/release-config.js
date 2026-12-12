/* V10 R3 — single source of truth for the RELEASE configuration (owner decision 2026-12-12: the published address stays https://valeriovarvaglione.github.io/Iacovone-Stadium-V4/,
   nothing is appended to it, every approved feature is ON by default).

   - RELEASE         what a visitor gets with NO parameters (and what the published build ships).
   - config(search)  the EFFECTIVE configuration for a URL: release defaults + the overrides that the build allows + the recovery level.
                     It never touches location / history: reading is pure (unit-tested in test/r3-release-config.test.js).
   - flag(name)      one effective value.
   - params          a URLSearchParams view of the effective configuration: legacy readers (`params.get('quality')`, `params.get('cam')` ...) keep working unchanged.

   Override policy (who may change what):
     USER_KEYS          always honoured, in every build: debug, quality, scene, intro, theme, crest, renderer, recovery (0|1|2), exp.
     EXPERIMENTAL_KEYS  (glb clad env lp int cam sb sky night veg led pcss …; and in dev/LAN/debug ANY other key: motion, prog, … features still in experiment) honoured ONLY when the build is a dev/LAN preview or the URL asks for it explicitly
                        with ?debug=1 or ?exp=1 (debug, benchmark, voluntary tests). In the production build a link without those ignores them, so an OLD shared link such as
                        ?glb=r2-all&clad=P&env=v10&lp=low&int=v10&cam=fast&sb=v10&sky=B&night=r2 gives exactly the same page as the bare address.
     glb                additionally restricted to the models the build ships (VITE_RELEASE_MODELS), so an old link to a model that no longer exists (?glb=exp-all) falls back to the release model
                        instead of a 404 (which would have ended in the 2D fallback).
     release=off        dev/LAN only: every experimental default OFF and the V9 baseline model (the pre-R2 behaviour of an address without parameters, used by old comparison scripts).
   Recovery levels (TASK 3) change the effective configuration, see RECOVERY below. */

const ENV = (typeof import.meta !== 'undefined' && import.meta.env) || {};

export const RELEASE = Object.freeze({
  model: 'r3-all',        // GLB: public/v10/<model>-web.glb in dev, versioned file in the published build
  clad: 'P', env: 'v10', lp: 'low', int: 'v10', cam: 'fast', sb: 'v10', sky: 'B', night: 'r2', veg: 'on', led: 'soft', pcss: 'on', motion: 'smooth',
  // R3 functions of the other agents (camera profile `motion`, progressive loading `prog`, ...): the owner adds the key HERE with the APPROVED default and reads it with params.get(key) / flag(key).
  // Until then such a key is not part of the release: it only exists when the URL asks for it in dev, LAN preview or ?debug=1 / ?exp=1 (pass-through below), so nothing changes by default.
});
export const USER_KEYS = Object.freeze(['debug', 'quality', 'scene', 'intro', 'theme', 'crest', 'renderer', 'recovery', 'exp']);
export const EXPERIMENTAL_KEYS = Object.freeze(Object.keys(RELEASE).filter(k => k !== 'model').concat('glb'));
/** the V9 baseline: what dev addresses without parameters meant before R3 */
export const BASELINE = Object.freeze({ glb: null, clad: 'off', env: 'off', lp: 'off', int: 'off', cam: 'off', sb: 'off', sky: 'off', night: 'off', veg: 'off', led: 'off', pcss: 'off' });

/** recovery level -> what is simplified (TASK 3). Level 0 = nothing. Only WebGL2 absence skips recovery (nothing to simplify). */
export const RECOVERY = Object.freeze({
  0: { dprCap: Infinity, antialias: true, hdri: true, pmrem: true, shadows: true, label: 'normale' },
  1: { dprCap: 1, antialias: false, hdri: false, pmrem: true, shadows: false, label: 'leggero', off: ['clad', 'env', 'int', 'sb', 'sky', 'night', 'veg', 'led', 'pcss', 'prog'], quality: 'LOW' },
  2: { dprCap: 0.75, antialias: false, hdri: false, pmrem: false, shadows: false, label: 'minimo', off: ['clad', 'env', 'int', 'sb', 'sky', 'night', 'veg', 'led', 'pcss', 'prog'], quality: 'LOW' },
});
export const MAX_RECOVERY = 2;

/** build-time context (Vite env). Tests pass their own. */
export function buildContext(env = ENV) {
  const lan = env.VITE_PILOT_PREVIEW === '1';
  return {
    dev: !!env.DEV, lan, production: !env.DEV && !lan,
    models: (env.VITE_RELEASE_MODELS ?? '').split(',').map(s => s.trim()).filter(Boolean),      // models the build ships (production); unrestricted in dev/LAN
    modelFile: env.VITE_RELEASE_MODEL_FILE || null,                                             // versioned release GLB, e.g. v10/r2-all-web.1a2b3c4d.glb
    build: { id: env.VITE_BUILD_ID || 'dev', commit: env.VITE_BUILD_COMMIT || null, date: env.VITE_BUILD_DATE || null, release: env.VITE_RELEASE_ID || null },
  };
}

/** public/ files that are loaded by name (textures, HDRI): a content revision in the query string, injected at build time by build-pages.mjs, so a stale browser/CDN copy can never be mixed with a new bundle */
export const ASSET_REV = ENV.VITE_ASSET_REV || '';
export const assetUrl = (path, base = ENV.BASE_URL ?? './') => `${base}${path}${ASSET_REV ? `?v=${ASSET_REV}` : ''}`;

const MODEL_NAME = /^[\w-]+$/;
const cache = new Map();

/** @returns the effective configuration (frozen). `recoveryLevel`: level decided by the boot sequence (sessionStorage), the URL ?recovery=N is only a manual override for tests. */
export function config(search = typeof location === 'undefined' ? '' : location.search, ctx = buildContext(), { recoveryLevel = null } = {}) {
  const key = `${search}|${ctx.dev}|${ctx.lan}|${ctx.models}|${ctx.modelFile}|${recoveryLevel}`;
  if (cache.has(key)) return cache.get(key);
  const url = new URLSearchParams(search), ignored = [], source = {};
  const experimentalAllowed = ctx.dev || ctx.lan || url.get('debug') === '1' || url.get('exp') === '1';
  // a production build made WITHOUT release metadata (plain `npm run build` -> dist-premium, local launcher) ships only the V9 model: it must not ask for a model it does not have
  const baseline = ((ctx.dev || ctx.lan) && url.get('release') === 'off') || (ctx.production && !ctx.modelFile);
  const values = { glb: baseline ? null : RELEASE.model };
  for (const k of Object.keys(RELEASE)) if (k !== 'model') values[k] = baseline ? BASELINE[k] : RELEASE[k];
  for (const k of Object.keys(values)) source[k] = baseline ? 'baseline' : 'release';
  for (const k of EXPERIMENTAL_KEYS) {
    if (!url.has(k)) continue;
    const v = url.get(k);
    if (!experimentalAllowed) { if (v !== String(values[k] ?? '')) ignored.push(k); continue; }       // production + no debug/exp: the link keeps working, the parameter is ignored
    if (k === 'glb' && (!MODEL_NAME.test(v) || (ctx.production && !ctx.models.includes(v)))) { ignored.push(k); continue; }   // never a model the build does not ship
    values[k] = v; source[k] = 'url';
  }
  const out = { ...values };
  for (const k of USER_KEYS) if (url.has(k)) { out[k] = url.get(k); source[k] = 'url'; }
  if (experimentalAllowed) for (const [k, v] of url) if (!(k in out) && !EXPERIMENTAL_KEYS.includes(k) && k !== 'release') { out[k] = v; source[k] = 'url'; }     // keys of features still in experiment (motion, prog, ...): dev / LAN / debug only
  const level = recoveryLevel ?? Math.min(MAX_RECOVERY, Math.max(0, Number.parseInt(url.get('recovery') ?? '0', 10) || 0));
  const rec = RECOVERY[level];
  if (level > 0) { for (const k of rec.off) if (k in out) { out[k] = 'off'; source[k] = 'recovery'; } out.quality = rec.quality; out.intro = '0'; source.quality = source.intro = 'recovery'; }
  out.recovery = String(level);
  const params = new URLSearchParams(); for (const [k, v] of Object.entries(out)) if (v !== null && v !== undefined && v !== '') params.set(k, String(v));
  const cfg = Object.freeze({
    ...out, params, source: Object.freeze(source), ignored: Object.freeze(ignored),
    debug: out.debug === '1', flat: out.scene === '0', recoveryLevel: level, recoveryPlan: rec,
    // the photographic HDRI (1.2 MB + float decode + PMREM) is only needed when neither the release sky (atmosphere-v10 B/C, own dome + IBL) nor a recovery level replaces it
    hdri: out.hdri === 'on' ? rec.hdri : out.hdri === 'off' ? false : rec.hdri && !(String(out.env) === 'v10' && ['B', 'C'].includes(String(out.sky).toUpperCase())),      // ?hdri=on|off: A/B switch for debug and benchmarks
    production: ctx.production, experimentalAllowed, baseline, build: ctx.build,
    modelUrl: (base = './') => (ctx.production || (ctx.lan && ctx.modelFile && out.glb === RELEASE.model)) && ctx.modelFile ? `${base}${ctx.modelFile}`
      : (out.glb && MODEL_NAME.test(out.glb) ? `${base}v10/${out.glb}-web.glb` : `${base}iacovone-v4-professional-web.glb`),
  });
  if (cache.size > 40) cache.clear();
  cache.set(key, cfg); return cfg;
}
export const flag = (name, search) => config(search)[name];
/** what a bare address gives, as a plain object (tests, check-build, diagnostics) */
export const releaseDefaults = () => ({ glb: RELEASE.model, ...Object.fromEntries(Object.entries(RELEASE).filter(([k]) => k !== 'model')) });
/** sessionStorage key shared by main-premium (boot sequence) and diagnostics */
export const RECOVERY_KEY = 'iacovone.recovery';
