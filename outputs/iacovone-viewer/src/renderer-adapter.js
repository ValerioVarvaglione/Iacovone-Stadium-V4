/* V9 renderer adapter. One place decides which backend the viewer really uses and reports it truthfully.
   - ?renderer=auto (default) | webgl | webgpu (experimental)
   - production = WebGLRenderer. The WebGPU path exists only in lab/ (three WebGPURenderer, Babylon): the production materials are GLSL patches
     (pitch detail, ground softening, expanded metal, instanced seats) that WebGPURenderer ignores, so asking for webgpu keeps WebGL and says so.
   - the report NEVER claims WebGPU while the backend is WebGL: `active` is read from the renderer that was actually created.
   - WebGL context loss is handled: preventDefault, wait for restore, redraw; if it does not come back within graceMs the caller falls back to the flat (no-3D) mode. */
export const RENDERER_MODES = ['auto', 'webgl', 'webgpu'];

/** Pure decision (unit-tested). */
export function resolveRenderer({ requested = 'auto', hasWebGL2 = true, hasWebGPU = false } = {}) {
  const asked = RENDERER_MODES.includes(requested) ? requested : 'auto';
  if (!hasWebGL2) return { requested: asked, active: 'none', backend: null, reason: 'WebGL2 unavailable: flat mode', hasWebGPU };
  if (asked === 'webgpu') return { requested: asked, active: 'webgl', backend: 'WebGL2', reason: hasWebGPU ? 'WebGPU path is a lab prototype (lab/): production materials are not ported to TSL, WebGL2 kept' : 'WebGPU unavailable in this browser, WebGL2 kept', hasWebGPU };
  return { requested: asked, active: 'webgl', backend: 'WebGL2', reason: asked === 'auto' ? 'auto: WebGL2 is the production backend' : 'forced WebGL2', hasWebGPU };
}

/** typed failures so main-premium can say WHY the page is in 2D (R3 diagnostics) */
export class RendererUnavailableError extends Error { constructor(code, message, cause) { super(message); this.name = 'RendererUnavailableError'; this.code = code; this.cause = cause; } }

/** recovery > 0 (R3, see release-config.js RECOVERY): no MSAA and no 'high-performance' request, the two options that make context creation fail or use the discrete/extra memory on some phones. */
export function createRenderer(THREE, { params = new URLSearchParams(), options = {}, recovery = 0 } = {}) {
  const requested = (params.get('renderer') || 'auto').toLowerCase();
  const decision = resolveRenderer({ requested, hasWebGL2: typeof WebGL2RenderingContext !== 'undefined', hasWebGPU: typeof navigator !== 'undefined' && !!navigator.gpu });
  if (decision.active === 'none') throw new RendererUnavailableError('no-webgl2', 'WebGL2 is not available in this browser');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: recovery === 0, powerPreference: recovery === 0 ? 'high-performance' : 'default', ...options }); }
  catch (error) { throw new RendererUnavailableError('renderer-create', `WebGLRenderer could not be created: ${error?.message ?? error}`, error); }
  const gl = renderer.getContext(), info = gl.getExtension?.('WEBGL_debug_renderer_info');
  const report = { ...decision, active: renderer.capabilities.isWebGL2 ? 'webgl' : 'webgl1', backend: renderer.capabilities.isWebGL2 ? 'WebGL2' : 'WebGL1', gpu: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : null, contextLosses: 0, contextRestored: 0, recovery };
  return { renderer, report };
}

/** Context loss handling. Returns a disposer. */
export function watchContext(canvas, report, { onLost, onRestored, onFailed, graceMs = 4000 } = {}) {
  let timer = null;
  const hidden = () => typeof document !== 'undefined' && document.hidden;
  // R3: a context lost while the page is in the background (phone: app switch, lock screen, memory pressure) is normally restored when the user comes back.
  // The grace period therefore only runs while the page is visible; it used to expire in the background and drop a returning user into the 2D mode.
  const arm = () => { clearTimeout(timer); if (!report.lost) return; if (hidden()) return; timer = setTimeout(() => { if (report.lost) onFailed?.(); }, graceMs); };
  const lost = event => { event.preventDefault(); report.contextLosses++; report.lost = true; onLost?.(); arm(); };
  const restored = () => { clearTimeout(timer); report.lost = false; report.contextRestored++; onRestored?.(); };
  const visible = () => { if (!hidden()) arm(); };
  canvas.addEventListener('webglcontextlost', lost, false); canvas.addEventListener('webglcontextrestored', restored, false);
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', visible);
  return () => { clearTimeout(timer); canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', restored); if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', visible); };
}
