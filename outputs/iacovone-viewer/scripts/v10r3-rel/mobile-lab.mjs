// R3 mobile-failure lab. Reproduces, in ONE headless Chrome (Apple M1 GPU unless a scenario says otherwise), the conditions that can drop a phone into the 2D fallback and records what the page does.
// EVERYTHING HERE IS EMULATION ON A DESKTOP MAC: no phone, no Safari iOS, no Android GPU. A scenario that "passes" proves the page logic, not the phone.
// Usage: node --experimental-websocket scripts/v10r3-rel/mobile-lab.mjs <scenario> [--dist=dist-pages] [--out=file.json] [--net=4g|slow4g|3g] [--cpu=4] [--ms=90000] [--url-suffix='?debug=1'] [--no-mobile]
// Scenarios: baseline | budget | nowebgl2 | webgl1only | glb404 | chunk404-once | chunk404 | ctxlost | onmodel-transient | onmodel-permanent | create-fail-transient | slow | cached | swiftshader | limits8 | nowasm
// Writes only the JSON given with --out (outside any data folder).
import { createServer } from 'node:http';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { extname, join, resolve } from 'node:path';
import { launch, sleep } from '../v9/cdp.mjs';

const args = process.argv.slice(2), scenario = args.find(a => !a.startsWith('--')) ?? 'baseline';
const opt = (name, def) => args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? def;
const root = resolve(new URL('../..', import.meta.url).pathname), dist = resolve(root, opt('dist', 'dist-pages')), maxMs = Number(opt('ms', 90000)), out = opt('out', null);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary', '.hdr': 'application/octet-stream', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
const NET = { '4g': { latency: 170, downloadThroughput: 9 * 125000, uploadThroughput: 3 * 125000 }, slow4g: { latency: 150, downloadThroughput: 1.6 * 125000, uploadThroughput: 0.75 * 125000 }, '3g': { latency: 562, downloadThroughput: 1.6 * 125000, uploadThroughput: 0.75 * 125000 }, slow3g: { latency: 400, downloadThroughput: 0.4 * 125000, uploadThroughput: 0.4 * 125000 } };

// ---- scenario table: server faults, init script (runs before every page script, also after each reload), flags, network
const S = {
  baseline: {}, budget: { budget: true }, cached: { cached: true }, slow: { net: opt('net', 'slow4g') },
  nowebgl2: { init: `const g=HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext=function(t,...a){ if(t==='webgl2') return null; return g.call(this,t,...a); };` },
  'permanent-retry': { retry: true, init: `const g=HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext=function(t,...a){ if(t==='2d') return null; return g.call(this,t,...a); };` },
  webgl1only: { init: `const g=HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext=function(t,...a){ if(t==='webgl2') return null; return g.call(this,t,...a); };` },
  glb404: { faults: [{ re: /\/v10\/.*\.glb$/, status: 404 }] },
  chunk404: { faults: [{ re: /\/assets\/scene-3d-.*\.js$/, status: 404 }] },
  'chunk404-once': { faults: [{ re: /\/assets\/scene-3d-.*\.js$/, status: 404, once: true }] },
  ctxlost: { ctxlost: true },
  // an exception inside the model preparation (here: the 2D canvas the cladding textures need), only at recovery level 0 / always
  'onmodel-transient': { init: `const lvl=()=>{try{return JSON.parse(sessionStorage.getItem('iacovone.recovery')||'{}').level||0}catch{return 0}}; const c=CanvasRenderingContext2D.prototype.createImageData; CanvasRenderingContext2D.prototype.createImageData=function(...a){ if(lvl()===0) throw new Error('INJECTED createImageData failure'); return c.apply(this,a); };` },
  'onmodel-permanent': { init: `const g=HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext=function(t,...a){ if(t==='2d') return null; return g.call(this,t,...a); };` },
  'create-fail-transient': { init: `const lvl=()=>{try{return JSON.parse(sessionStorage.getItem('iacovone.recovery')||'{}').level||0}catch{return 0}}; const g=HTMLCanvasElement.prototype.getContext; let n=0; HTMLCanvasElement.prototype.getContext=function(t,o,...a){ if(t==='webgl2' && o && o.antialias===true && lvl()===0) return null; return g.call(this,t,o,...a); };` },
  limits8: { init: `const P=WebGL2RenderingContext.prototype.getParameter, F={0x8872:8,0x8DFC:8,0x8DFD:64,0x0D33:2048,0x8B4C:0,0x8DFB:128}; WebGL2RenderingContext.prototype.getParameter=function(p){ return p in F ? F[p] : P.call(this,p); };` },
  nowasm: { init: `delete window.WebAssembly;` },
  swiftshader: { flags: ['--disable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
};
const sc = S[scenario]; if (!sc) { console.error('unknown scenario', scenario, Object.keys(S).join(' ')); process.exit(2); }

// ---- static server with GitHub-Pages-like caching and fault injection
const stats = { requests: [], faultsFired: 0 }; const fired = new Set();
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname), t0 = Date.now();
  const fault = (sc.faults ?? []).find(f => f.re.test(path) && !(f.once && fired.has(f.re)));
  if (fault) { fired.add(fault.re); stats.faultsFired++; stats.requests.push({ path, status: fault.status, fault: true }); res.writeHead(fault.status, { 'content-type': 'text/html' }); res.end('<!doctype html><title>404</title>Not found'); return; }
  let file = join(dist, path === '/' ? 'index.html' : path);
  try { const st = await stat(file); const body = await readFile(file); const etag = `"${createHash('md5').update(body).digest('hex').slice(0, 16)}"`;
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, { etag }); res.end(); stats.requests.push({ path, status: 304 }); return; }
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'content-length': body.length, 'cache-control': 'max-age=600', etag, 'last-modified': st.mtime.toUTCString() }); res.end(body); stats.requests.push({ path, status: 200, bytes: body.length });
  } catch { stats.requests.push({ path, status: 404 }); res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${server.address().port}/`;

// ---- Chrome
const mobile = !args.includes('--no-mobile');
const page = await launch({ width: mobile ? 390 : 1440, height: mobile ? 844 : 900, dpr: mobile ? 3 : 1, mobile, extraFlags: sc.flags ?? [] });
await page.send('Network.enable'); if (!sc.cached) await page.send('Network.setCacheDisabled', { cacheDisabled: true });
const net = NET[opt('net', sc.net ?? '')]; if (net) await page.send('Network.emulateNetworkConditions', { offline: false, ...net });
if (opt('cpu', null)) await page.send('Emulation.setCPUThrottlingRate', { rate: Number(opt('cpu')) });
const INSTR = `(() => { const progs = []; const L = WebGL2RenderingContext.prototype.linkProgram; WebGL2RenderingContext.prototype.linkProgram = function (p) { const t = performance.now(); L.call(this, p); const ms = performance.now() - t; const sh = this.getAttachedShaders(p) || []; const src = {}; for (const x of sh) src[this.getShaderParameter(x, this.SHADER_TYPE) === this.VERTEX_SHADER ? 'vs' : 'fs'] = this.getShaderSource(x); progs.push({ p, gl: this, ms, src }); }; window.__glProgs = progs; })();`;
const init = [sc.init, sc.budget ? INSTR : null].filter(Boolean).join('\n');
if (init) await page.send('Page.addScriptToEvaluateOnNewDocument', { source: init });
const consoleLog = [], pump = setInterval(() => { for (const m of page.events.splice(0)) { if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) consoleLog.push(`${m.params.type}: ${m.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 200)}`); if (m.method === 'Runtime.exceptionThrown') consoleLog.push(`exception: ${(m.params.exceptionDetails?.exception?.description ?? '').slice(0, 200)}`); } }, 50);

const urlSuffix = opt('url-suffix', sc.budget ? '?debug=1&intro=0' : '?debug=1');
const t0 = Date.now(); await page.send('Page.navigate', { url: base + urlSuffix });
const timeline = []; let last = '', ctxDone = false, final = null, settled = 0, firstOrigin = null;
const probe = `(() => ({ origin: Math.round(performance.timeOrigin), scene: document.querySelector('#app')?.dataset.scene ?? null, rec: window.__r3?.record?.() ?? null, level: window.__r3?.cfg?.recoveryLevel ?? null, progress: document.querySelector('#progress')?.style.width ?? null,
  skipHidden: document.querySelector('#skip-3d')?.hidden ?? null, retry: !!document.querySelector('#retry3d'), sub: document.querySelector('#intro .sub')?.textContent?.slice(0, 80) ?? null, introDone: document.querySelector('#intro')?.classList.contains('done') ?? null,
  loaded: !!(window.__iacovone?.state?.().loaded), url: location.href }))()`;
if (sc.ctxlost) {   // select two seats, wait for the 3D scene, then lose the context WITHOUT restoring it
  for (let i = 0; i < 400; i++) { await sleep(250); const p = await page.evaluate(probe); if (p?.loaded && p.introDone !== null) break; }
  await sleep(1500);
  firstOrigin = (await page.evaluate(probe)).origin; console.error('ctxlost: selecting seats and losing the context');
  await page.evaluate(`(() => { const s = window.__booking.selection, ids = window.__booking.provider ? [] : []; const lay = [...document.querySelectorAll('[data-seat]')]; return true; })()`);
  const picked = await page.evaluate(`(() => { const { selection, provider } = window.__booking; const ids = []; const seats = window.__iacovone.seats()?.seats ?? []; for (const s of seats) { if (ids.length >= 2) break; if (selection.toggle(s.id).ok) ids.push(s.id); } return ids; })()`);
  timeline.push({ at: Date.now() - t0, event: 'selected', ids: picked });
  await page.evaluate(`(() => { const c = document.querySelector('#viewport canvas'); const ext = c.getContext('webgl2').getExtension('WEBGL_lose_context'); window.__lose = ext; ext.loseContext(); return true; })()`);
  ctxDone = true; timeline.push({ at: Date.now() - t0, event: 'context lost (no restore)' });
}
while (Date.now() - t0 < maxMs) {
  await sleep(500);
  let p; try { p = await page.evaluate(probe); } catch { continue; }
  if (!p || p.error) continue;
  const key = JSON.stringify([p.origin, p.scene, p.level, p.retry, p.skipHidden, p.loaded, p.rec?.status, p.sub]);
  if (key !== last) { last = key; timeline.push({ at: Date.now() - t0, scene: p.scene, level: p.level, status: p.rec?.status, attempts: p.rec?.attempts, loaded: p.loaded, retry: p.retry, skipShown: p.skipHidden === false, progress: p.progress, sub: p.sub, reload: timeline.length && timeline.at(-1).origin !== undefined ? undefined : undefined, origin: p.origin }); }
  firstOrigin ??= p.origin;
  const reloaded = p.origin !== firstOrigin, done = sc.ctxlost ? (reloaded && p.loaded && p.introDone) || p.scene === 'flat' : (p.scene === '3d' && p.loaded && p.introDone) || p.scene === 'flat';
  if (done) { settled++; if (settled >= 6) { final = p; break; } } else settled = 0;
}
if (sc.retry && final?.scene === 'flat') {       // "Riprova 3D": choose two seats in the 2D mode, press the button, and check that the reload cycle keeps them
  const picked = await page.evaluate(`(() => { const { selection } = window.__booking; const ids = []; for (const id of ['L-00-0000', 'L-00-0001']) if (selection.toggle(id).ok) ids.push(id); return ids; })()`);
  timeline.push({ at: Date.now() - t0, event: 'selected in 2D', ids: picked });
  if (opt('shot', null)) await page.shot(resolve(opt('shot')).replace(/(\.\w+)$/, '-flat$1'));
  firstOrigin = (await page.evaluate(probe)).origin; await page.evaluate(`document.querySelector('#retry3d-btn').click()`); timeline.push({ at: Date.now() - t0, event: 'clicked Riprova 3D' }); final = null; settled = 0;
  while (Date.now() - t0 < maxMs + 60000) {
    await sleep(500); let p; try { p = await page.evaluate(probe); } catch { continue; } if (!p || p.error) continue;
    const key = JSON.stringify([p.origin, p.scene, p.level, p.retry, p.rec?.status, p.rec?.attempts]); if (key !== last) { last = key; timeline.push({ at: Date.now() - t0, scene: p.scene, level: p.level, status: p.rec?.status, attempts: p.rec?.attempts, retry: p.retry, selection: p.rec?.selection }); }
    if (p.origin !== firstOrigin && (p.scene === 'flat' || (p.scene === '3d' && p.loaded))) { settled++; if (settled >= 6) { final = p; break; } } else settled = 0;
  }
}
if (sc.cached && final) {     // second visit in the same browser profile: the HTTP cache (max-age=600 like GitHub Pages) decides what is requested again
  const before = stats.requests.length; await page.send('Page.navigate', { url: base + urlSuffix }); const t1 = Date.now(); let ok = false;
  for (let i = 0; i < 200 && !ok; i++) { await sleep(250); try { ok = (await page.evaluate(probe))?.loaded; } catch { /* navigating */ } }
  const second = stats.requests.slice(before); timeline.push({ at: Date.now() - t0, event: 'second visit', loadedAfterMs: Date.now() - t1, requests: second.length, bytes: second.reduce((s, r) => s + (r.bytes ?? 0), 0), notModified: second.filter(r => r.status === 304).length, paths: second.map(r => `${r.status} ${r.path}`) });
}
await sleep(500);
if (opt('shot', null)) await page.shot(resolve(opt('shot')));
const result = { scenario, emulation: { mobile, viewport: mobile ? '390x844 @3x touch (EMULATED)' : '1440x900', network: net ? opt('net', sc.net) : 'none', cpuThrottle: opt('cpu', null), gpu: 'see report.webgl.unmaskedRenderer (real Apple M1 unless scenario swiftshader)' }, elapsedMs: Date.now() - t0, finished: !!final, timeline: timeline.map(({ origin, reload, ...t }) => t), reloads: new Set(timeline.map(t => t.origin).filter(Boolean)).size - 1 };
try {
  result.final = await page.evaluate(`(() => { const a = window.__iacovone, r = window.__r3, rep = r.report(); return { scene: document.querySelector('#app').dataset.scene, state: a.state?.() ?? null, level: r.cfg.recoveryLevel, effective: Object.fromEntries(r.cfg.params.entries()), url: location.href, search: location.search,
    selected: window.__booking.selection.ids(), record: r.record(), fallback: rep.mode3d.fallback2D, recovery: rep.mode3d.recovery, assetsFailed: rep.assets.failed, errors: rep.errors.log.slice(-8), marks: rep.timings.marksMs, webgl: { webgl2: rep.webgl.webgl2, renderer: rep.webgl.unmaskedRenderer, maxTex: rep.webgl.maxTextureSize, units: rep.webgl.maxTextureUnits, varying: rep.webgl.maxVaryingVectors, frag: rep.webgl.maxFragmentUniformVectors },
    renderer: a.renderer ? { dpr: a.renderer.getPixelRatio(), shadows: a.renderer.shadowMap.enabled, env: !!a.scene?.environment, programs: a.renderer.info.programs?.length ?? null, aa: a.renderer.getContext()?.getContextAttributes?.()?.antialias } : null, quality: rep.scene?.quality ?? null }; })()`);
} catch (error) { result.finalError = String(error); }
if (sc.budget) result.budget = await page.evaluate(`(() => {
  const SAMPLERS = new Set([0x8B5E, 0x8B60, 0x8DC1, 0x8B5F, 0x8DC2, 0x8DC4, 0x8DCA, 0x8DCB, 0x8DD2, 0x8DD3, 0x8DC3, 0x8DC5, 0x8DCC, 0x8DCF, 0x8DD0, 0x8DD1, 0x8DD4]);
  const ROWS = { 0x8B5A: 2, 0x8B5B: 3, 0x8B5C: 4, 0x8B65: 2, 0x8B66: 3, 0x8B67: 2, 0x8B68: 4, 0x8B69: 3, 0x8B6A: 4 };
  const evalCond = (expr, defs) => { try { const e = expr.replace(/defined\\s*\\(?\\s*(\\w+)\\s*\\)?/g, (m, n) => (n in defs ? '1' : '0')).replace(/\\b([A-Za-z_]\\w*)\\b/g, (m, n) => (n in defs ? (defs[n] === '' ? '1' : defs[n]) : '0')); return !!Function('return (' + e + ')')(); } catch { return true; } };
  const varyingCount = src => { const defs = {}, stack = []; let active = true, rows = 0; const names = [];
    for (const raw of src.split('\\n')) { const line = raw.trim();
      let m;
      if ((m = line.match(/^#define\\s+(\\w+)(?:\\s+(.*))?$/))) { if (active && !line.includes('(')) defs[m[1]] = (m[2] ?? '').trim(); continue; }
      if ((m = line.match(/^#undef\\s+(\\w+)/))) { if (active) delete defs[m[1]]; continue; }
      if ((m = line.match(/^#ifdef\\s+(\\w+)/))) { stack.push({ was: active, taken: m[1] in defs }); active = active && (m[1] in defs); continue; }
      if ((m = line.match(/^#ifndef\\s+(\\w+)/))) { stack.push({ was: active, taken: !(m[1] in defs) }); active = active && !(m[1] in defs); continue; }
      if ((m = line.match(/^#if\\s+(.*)$/))) { const v = evalCond(m[1], defs); stack.push({ was: active, taken: v }); active = active && v; continue; }
      if ((m = line.match(/^#elif\\s+(.*)$/))) { const t = stack.at(-1); const v = !t.taken && evalCond(m[1], defs); t.taken = t.taken || v; active = t.was && v; continue; }
      if (line.startsWith('#else')) { const t = stack.at(-1); active = t.was && !t.taken; t.taken = true; continue; }
      if (line.startsWith('#endif')) { active = stack.pop().was; continue; }
      if (!active) continue;
      if ((m = line.match(/^(?:varying|out)\\s+(?:highp\\s+|mediump\\s+|lowp\\s+|flat\\s+|smooth\\s+)*(\\w+)\\s+(\\w+)(?:\\[(\\w+)\\])?\\s*;/))) { const t = m[1], n = m[3] ? (Number(m[3]) || Number(defs[m[3]]) || 1) : 1; const r = t === 'mat4' ? 4 : t === 'mat3' ? 3 : t === 'mat2' ? 2 : 1; rows += r * n; names.push(m[2]); } }
    return { rows, names }; };
  const out = [], seen = new Set();
  for (const { p, gl, ms, src } of window.__glProgs) { if (seen.has(p)) continue; seen.add(p); if (!gl.isProgram(p)) continue; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { out.push({ failed: true, log: (gl.getProgramInfoLog(p) || '').slice(0, 200) }); continue; }
    let samplers = 0, vec4 = 0; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i); if (SAMPLERS.has(u.type)) samplers += u.size; else vec4 += u.size * (ROWS[u.type] ?? 1); }
    const v = varyingCount(src.vs ?? ''); const attribs = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES);
    out.push({ samplers, uniformVec4: vec4, varyingRowsEst: v.rows, attribs, linkMs: +ms.toFixed(1), fsLines: (src.fs ?? '').split('\\n').length }); }
  const ok = out.filter(o => !o.failed), max = k => Math.max(...ok.map(o => o[k]));
  const gl0 = window.__glProgs[0]?.gl;
  return { programs: out.length, failed: out.filter(o => o.failed).length, maxSamplers: max('samplers'), over8: ok.filter(o => o.samplers > 8).length, over12: ok.filter(o => o.samplers > 12).length, over16: ok.filter(o => o.samplers > 16).length,
    maxUniformVec4_vs_plus_fs: max('uniformVec4'), over224: ok.filter(o => o.uniformVec4 > 224).length, maxVaryingRowsEstimate: max('varyingRowsEst'), over15: ok.filter(o => o.varyingRowsEst > 15).length, maxAttribs: max('attribs'),
    totalSyncLinkMs: +ok.reduce((s, o) => s + o.linkMs, 0).toFixed(0), worst: ok.sort((a, b) => b.samplers - a.samplers).slice(0, 5), deviceLimits: gl0 ? { maxTextureUnits: gl0.getParameter(gl0.MAX_TEXTURE_IMAGE_UNITS), maxVarying: gl0.getParameter(gl0.MAX_VARYING_VECTORS), maxFragUniform: gl0.getParameter(gl0.MAX_FRAGMENT_UNIFORM_VECTORS), maxVertUniform: gl0.getParameter(gl0.MAX_VERTEX_UNIFORM_VECTORS) } : null,
    webgl2SpecMinimums: { maxTextureUnits: 16, maxVarying: 15, maxFragUniform: 224, maxVertUniform: 256 } };
})()`);
result.requests = { count: stats.requests.length, faultsFired: stats.faultsFired, bytes: stats.requests.reduce((s, r) => s + (r.bytes ?? 0), 0), failed: stats.requests.filter(r => r.status >= 400), notModified: stats.requests.filter(r => r.status === 304).length };
result.console = consoleLog.slice(0, 12);
clearInterval(pump); await page.close(); server.close();
if (out) await writeFile(resolve(out), JSON.stringify(result, null, 2));
console.log(JSON.stringify({ scenario, finished: result.finished, elapsedMs: result.elapsedMs, reloads: result.reloads, final: result.final && { scene: result.final.scene, level: result.final.level, selected: result.final.selected, fallback: result.final.fallback, search: result.final.search, renderer: result.final.renderer }, budget: result.budget && { ...result.budget, worst: undefined }, requests: result.requests }, null, 1));
