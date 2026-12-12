/* R3 diagnostics (?debug=1). Everything a remote test of a phone needs, collected passively and handed over as ONE JSON report that the tester copies by hand.
   Nothing is sent anywhere. No IP, no cookie, no full user agent: only browser name+version, OS name+version, GPU renderer string (WebGL debug info), screen size.
   - install()            once, at boot: buffers console.error / window.onerror / unhandledrejection / resource load errors (last 50), vite:preloadError, WebGL context events
   - mark(name)           load-time milestones (ms since navigation start)
   - asset(...)           every asset the 3D scene asked for, loaded or FAILED
   - fallback(...)        the EXACT reason why the page is in 2D (set by main-premium.js, never inferred later)
   - probeGL()            WebGL2 capabilities from a throw-away context (limits, extensions, UNMASKED renderer), context released afterwards
   - report(sceneReport)  the JSON (schema iacovone-debug-report/2); the scene's own perfReport() is merged in as `scene` when the 3D scene exists
   - mountPanel()         "Copia report JSON" + a short text summary in #debug-panel (works in 2D mode too, where the scene never ran) */
import { buildContext, config, RECOVERY_KEY } from './release-config.js';

const LIMIT = 50;
const push = (list, item) => { list.push(item); if (list.length > LIMIT) list.shift(); };
const nowMs = () => (typeof performance !== 'undefined' ? Math.round(performance.now()) : 0);
const cut = (value, n = 300) => String(value ?? '').slice(0, n);

/** UA -> {browser, browserVersion, os, osVersion, mobile}. The raw string is never stored or reported. */
export function parseUA(ua = '', { maxTouchPoints = 0, platform = '' } = {}) {
  const grab = (re, i = 1) => ua.match(re)?.[i]?.replace(/_/g, '.') ?? null;
  let os = 'unknown', osVersion = null;
  if (/iPhone|iPad|iPod/.test(ua)) { os = 'iOS'; osVersion = grab(/OS (\d+[._\d]*)/); }
  else if (/Android/.test(ua)) { os = 'Android'; osVersion = grab(/Android (\d+[.\d]*)/); }
  else if (/Windows/.test(ua)) { os = 'Windows'; osVersion = grab(/Windows NT (\d+[.\d]*)/); }
  else if (/Mac OS X/.test(ua)) { os = maxTouchPoints > 1 ? 'iPadOS' : 'macOS'; osVersion = grab(/Mac OS X (\d+[._\d]*)/); }
  else if (/Linux|CrOS/.test(ua)) os = 'Linux';
  let browser = 'unknown', browserVersion = null;
  if (/EdgiOS|EdgA|Edg\//.test(ua)) { browser = 'Edge'; browserVersion = grab(/(?:EdgiOS|EdgA|Edg)\/(\d+[.\d]*)/); }
  else if (/FxiOS|Firefox\//.test(ua)) { browser = 'Firefox'; browserVersion = grab(/(?:FxiOS|Firefox)\/(\d+[.\d]*)/); }
  else if (/SamsungBrowser/.test(ua)) { browser = 'Samsung Internet'; browserVersion = grab(/SamsungBrowser\/(\d+[.\d]*)/); }
  else if (/CriOS|Chrome\//.test(ua)) { browser = os === 'iOS' ? 'Chrome (iOS, motore WebKit)' : 'Chrome'; browserVersion = grab(/(?:CriOS|Chrome)\/(\d+[.\d]*)/); }
  else if (/Safari\//.test(ua) && /Version\//.test(ua)) { browser = 'Safari'; browserVersion = grab(/Version\/(\d+[.\d]*)/); }
  else if (/Mobile\/|AppleWebKit/.test(ua) && os === 'iOS') { browser = 'WebView iOS (in-app)'; }
  const inApp = /FBAN|FBAV|Instagram|Line\/|MicroMessenger|; wv\)|WhatsApp|GSA\//.test(ua);
  return { browser, browserVersion, os, osVersion, mobile: /Mobi|iPhone|iPad|Android/.test(ua) || (platform === 'MacIntel' && maxTouchPoints > 1), inAppBrowser: inApp };
}

const state = { installed: false, marks: {}, assets: [], errors: [], shader: [], context: [], fallback: null, recovery: null, gl: null, preloadErrors: [], notes: [] };

export const diag = {
  state,
  mark(name) { state.marks[name] ??= nowMs(); },
  asset({ url, kind = 'asset', ok, ms = null, bytes = null, status = null, error = null }) { push(state.assets, { url: cut(url, 160), kind, ok: !!ok, ms, bytes, status, error: error ? cut(error?.message ?? error, 200) : null, at: nowMs() }); },
  error(kind, message, extra = {}) { push(state.errors, { at: nowMs(), kind, message: cut(message), ...extra }); },
  shaderError(info) { push(state.shader, { at: nowMs(), ...info }); },
  contextEvent(type) { push(state.context, { at: nowMs(), type }); },
  note(text) { push(state.notes, { at: nowMs(), text: cut(text, 200) }); },
  /** the exact reason of the 2D fallback: {cause, message, level, detail}. First one wins per attempt; the last one is what the user ended with. */
  fallback(info) { state.fallback = { at: nowMs(), ...info, message: cut(info.message, 300) }; },
  recovery(info) { state.recovery = { ...(state.recovery ?? {}), ...info }; },
  clear() { Object.assign(state, { marks: {}, assets: [], errors: [], shader: [], context: [], fallback: null, preloadErrors: [], notes: [] }); },
};

/** passive error buffers. Idempotent. console.error still reaches the console. */
export function install(win = globalThis) {
  if (state.installed || !win.addEventListener) return;
  state.installed = true;
  const original = win.console?.error?.bind(win.console);
  if (original) win.console.error = (...args) => { try { diag.error('console.error', args.map(a => (a instanceof Error ? `${a.name}: ${a.message}` : typeof a === 'string' ? a : (() => { try { return JSON.stringify(a); } catch { return String(a); } })())).join(' ')); } catch { /* never break logging */ } original(...args); };
  win.addEventListener('error', event => {
    const target = event.target;
    if (target && target !== win && (target.src || target.href)) diag.error('resource', `failed to load ${target.tagName?.toLowerCase()} ${cut(target.src || target.href, 160)}`);
    else diag.error('window.onerror', `${event.message ?? ''} @${cut(event.filename?.split('/').pop(), 60)}:${event.lineno ?? 0}`);
  }, true);
  win.addEventListener('unhandledrejection', event => diag.error('unhandledrejection', event.reason?.message ?? event.reason));
  win.addEventListener('vite:preloadError', event => { push(state.preloadErrors, { at: nowMs(), message: cut(event.payload?.message ?? event.payload) }); diag.error('vite:preloadError', event.payload?.message ?? 'dynamic import failed'); });
}

/** WebGL capabilities from a throw-away canvas; the context is released immediately (iOS allows few live contexts). Never throws. */
export function probeGL(doc = globalThis.document) {
  if (state.gl) return state.gl;
  const out = { webgl2: false, webgl1: false, error: null };
  try {
    const canvas = doc.createElement('canvas');
    let gl = canvas.getContext('webgl2'); out.webgl2 = !!gl;
    if (!gl) { gl = canvas.getContext('webgl') ?? canvas.getContext('experimental-webgl'); out.webgl1 = !!gl; }
    if (gl) {
      const P = n => { try { return gl.getParameter(n); } catch { return null; } };
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      Object.assign(out, {
        renderer: P(gl.RENDERER), vendor: P(gl.VENDOR), version: P(gl.VERSION), glsl: P(gl.SHADING_LANGUAGE_VERSION),
        unmaskedRenderer: info ? P(info.UNMASKED_RENDERER_WEBGL) : null, unmaskedVendor: info ? P(info.UNMASKED_VENDOR_WEBGL) : null,
        maxTextureSize: P(gl.MAX_TEXTURE_SIZE), maxCubeMapSize: P(gl.MAX_CUBE_MAP_TEXTURE_SIZE), maxTextureUnits: P(gl.MAX_TEXTURE_IMAGE_UNITS), maxVertexTextureUnits: P(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS),
        maxCombinedTextureUnits: P(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS), maxVaryingVectors: P(gl.MAX_VARYING_VECTORS), maxFragmentUniformVectors: P(gl.MAX_FRAGMENT_UNIFORM_VECTORS), maxVertexUniformVectors: P(gl.MAX_VERTEX_UNIFORM_VECTORS),
        maxVertexAttribs: P(gl.MAX_VERTEX_ATTRIBS), maxSamples: out.webgl2 ? P(gl.MAX_SAMPLES) : null, maxRenderbufferSize: P(gl.MAX_RENDERBUFFER_SIZE), maxAnisotropy: null,
        highpFragment: (() => { try { const f = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT); return f ? f.precision > 0 : null; } catch { return null; } })(),
        extensions: Object.fromEntries(['EXT_color_buffer_float', 'EXT_color_buffer_half_float', 'OES_texture_float_linear', 'OES_texture_half_float_linear', 'EXT_texture_filter_anisotropic', 'WEBGL_compressed_texture_astc', 'WEBGL_compressed_texture_etc', 'WEBGL_compressed_texture_s3tc', 'KHR_parallel_shader_compile', 'OVR_multiview2'].map(n => [n, !!gl.getExtension(n)])),
        wasm: typeof WebAssembly === 'object', wasmSimd: (() => { try { return typeof WebAssembly === 'object' && WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch { return false; } })(),
      });
      const aniso = gl.getExtension('EXT_texture_filter_anisotropic'); if (aniso) out.maxAnisotropy = P(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch (error) { out.error = cut(error?.message ?? error, 200); }
  state.gl = out; return out;
}

function storedRecovery() { try { return JSON.parse(globalThis.sessionStorage?.getItem(RECOVERY_KEY) ?? 'null'); } catch { return null; } }

/** the JSON report. `sceneReport` = the scene's perfReport() when the 3D scene exists. */
export function report(sceneReport = null, { ctx = buildContext(), search = typeof location === 'undefined' ? '' : location.search } = {}) {
  const nav = typeof navigator === 'undefined' ? {} : navigator, win = globalThis, cfg = config(search, ctx);
  let resources = [];
  try {
    resources = performance.getEntriesByType('resource').filter(e => /\.(glb|hdr|jpg|png|js|css|woff2?)(\?|$)/.test(e.name)).map(e => ({
      url: cut(e.name.replace(location.origin, ''), 120), type: e.initiatorType, ms: Math.round(e.duration), transferKB: e.transferSize ? Math.round(e.transferSize / 1024) : e.transferSize === 0 ? 0 : null,
      bodyKB: e.encodedBodySize ? Math.round(e.encodedBodySize / 1024) : null, status: e.responseStatus ?? null,
    })).slice(-60);
  } catch { /* resource timing unavailable */ }
  const failed = state.assets.filter(a => !a.ok);
  return {
    schema: 'iacovone-debug-report/2', generatedAt: new Date().toISOString(),
    build: { ...cfg.build, production: cfg.production, mode: cfg.production ? 'production' : ctx.lan ? 'lan-preview' : 'dev' },
    page: win.location ? (/^(\d{1,3}\.){3}\d{1,3}$|^\[/.test(win.location.hostname) ? `${win.location.protocol}//<ip-locale>${win.location.port ? ':' + win.location.port : ''}` : win.location.origin) + win.location.pathname : null,      // a LAN preview's IP address is not reported
    config: { effective: Object.fromEntries(cfg.params.entries()), urlOverridesIgnored: cfg.ignored, recovery: cfg.recoveryLevel, recoveryPlan: cfg.recoveryPlan?.label, experimentalAllowed: cfg.experimentalAllowed, searchHadParams: !!search },
    device: { ...parseUA(nav.userAgent, { maxTouchPoints: nav.maxTouchPoints, platform: nav.platform }), screen: win.screen ? [win.screen.width, win.screen.height] : null, viewport: win.innerWidth ? [win.innerWidth, win.innerHeight] : null,
      devicePixelRatio: win.devicePixelRatio ?? null, secureContext: win.isSecureContext ?? null, deviceMemory: nav.deviceMemory ?? null, hardwareConcurrency: nav.hardwareConcurrency ?? null, maxTouchPoints: nav.maxTouchPoints ?? null,
      connection: nav.connection ? { effectiveType: nav.connection.effectiveType ?? null, downlinkMbps: nav.connection.downlink ?? null, rttMs: nav.connection.rtt ?? null, saveData: nav.connection.saveData ?? null } : null,
      language: nav.language ?? null },
    webgl: state.gl ?? probeGL(),
    mode3d: { fallback2D: state.fallback, recovery: { ...(state.recovery ?? {}), sessionStorage: storedRecovery() }, flat: state.fallback !== null },
    timings: { marksMs: state.marks, note: 'ms since navigation start' },
    assets: { failed, loaded: state.assets.filter(a => a.ok), resourceTiming: resources },
    errors: { shader: state.shader, context: state.context, preload: state.preloadErrors, log: state.errors, notes: state.notes },
    scene: sceneReport,
    privacy: 'No IP, cookie or full user agent. Nothing is sent: the text is copied to the clipboard by the person who tests.',
  };
}

const css = 'margin-top:8px;pointer-events:auto;font:600 11px ui-monospace,monospace;padding:6px 9px;border-radius:5px;border:1px solid #6d8a99;background:#12303d;color:#e6f2f6;cursor:pointer';
/** short human summary for the overlay (2D mode: the scene's own overlay is not running) */
export function summaryText(rep) {
  const g = rep.webgl, f = rep.mode3d.fallback2D, d = rep.device;
  return [`build ${rep.build.id} (${rep.build.mode})`, `${d.browser} ${d.browserVersion ?? ''} · ${d.os} ${d.osVersion ?? ''}${d.inAppBrowser ? ' · IN-APP' : ''}`,
    `WebGL2 ${g.webgl2 ? 'sì' : g.webgl1 ? 'NO (solo WebGL1)' : 'NO'} · ${g.unmaskedRenderer ?? g.renderer ?? 'GPU n/d'}`.slice(0, 80),
    `tex ${g.maxTextureSize} · unità ${g.maxTextureUnits} · varying ${g.maxVaryingVectors} · frag ${g.maxFragmentUniformVectors}`,
    f ? `2D: ${f.cause} — ${cut(f.message, 90)}` : '3D attivo', `recupero ${rep.config.recovery} · errori ${rep.errors.log.length} · asset falliti ${rep.assets.failed.length}`].join('\n');
}
export function mountPanel({ getSceneReport = () => globalThis.__iacovone?.report?.() ?? null, doc = globalThis.document } = {}) {
  const panel = doc.querySelector('#debug-panel'); if (!panel) return null;
  panel.hidden = false; panel.setAttribute('aria-hidden', 'false');
  let button = doc.querySelector('#debug-copy');
  if (!button) {
    button = doc.createElement('button'); button.type = 'button'; button.id = 'debug-copy'; button.textContent = 'Copia report JSON'; button.style.cssText = css; panel.append(button);
    button.addEventListener('click', async () => {
      let sceneReport = null; try { sceneReport = getSceneReport(); } catch (error) { sceneReport = { error: cut(error?.message ?? error) }; }
      const text = JSON.stringify(report(sceneReport), null, 2);
      // navigator.clipboard needs a secure context (https or localhost): on a plain http://192.168.x.x LAN preview (iPhone) it is absent, so there is an execCommand path and, if that fails too,
      // the JSON is shown in a read-only box the tester can select and copy by hand
      let copied = false;
      try { await navigator.clipboard.writeText(text); copied = true; } catch { /* insecure context or denied */ }
      if (!copied) { const ta = doc.createElement('textarea'); ta.value = text; ta.readOnly = false; ta.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;font-size:16px'; doc.body.append(ta); ta.focus(); ta.select(); try { ta.setSelectionRange(0, text.length); copied = doc.execCommand('copy'); } catch { copied = false; } ta.remove(); }
      if (copied) { doc.querySelector('#debug-json')?.remove(); button.textContent = 'Copiato ✓'; }
      else { let box = doc.querySelector('#debug-json'); if (!box) { box = doc.createElement('textarea'); box.id = 'debug-json'; box.readOnly = true; box.rows = 6; box.style.cssText = 'display:block;width:100%;margin-top:8px;pointer-events:auto;font:11px ui-monospace,monospace;background:#0b1e28;color:#cfe;border:1px solid #6d8a99;border-radius:5px'; panel.append(box); } box.value = text; box.focus(); box.select(); button.textContent = 'Seleziona tutto e copia a mano'; }
      setTimeout(() => { button.textContent = 'Copia report JSON'; }, 2200);
    });
  }
  return { refresh: () => { const pre = doc.querySelector('#debug-metrics'); if (pre && !globalThis.__iacovone?.report) pre.textContent = summaryText(report(null)); } };
}
