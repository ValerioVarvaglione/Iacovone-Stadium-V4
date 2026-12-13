// NX0 baseline of the published V10 R3 viewer (or any build): load cost, byte accounting and per-phase frame pacing.
// Headless Chrome over CDP on the real Apple M1 GPU (ANGLE/Metal); "mobile" = emulated viewport/DPR/touch, NOT a phone.
// Usage: node --experimental-websocket scripts/next/baseline-r3.mjs <baseUrl> <out.json> [--mobile] [--label x] [--runs 3] [--seconds 3]
// Each run = one fresh Chrome profile: a COLD load (empty cache) followed by a WARM load (same profile, HTTP cache primed), then the phase tour on the warm page.
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { loadavg } from 'node:os';
import { launch, sleep } from '../v9/cdp.mjs';

const args = process.argv.slice(2), flag = n => args.includes(n), opt = (n, f) => (args.includes(n) ? args[args.indexOf(n) + 1] : f);
const [base, outArg] = args, out = resolve(outArg), mobile = flag('--mobile'), runs = Number(opt('--runs', 3)), seconds = Number(opt('--seconds', 3));
const [W, H, DPR] = mobile ? [414, 896, 2] : [1440, 900, 1];                       // 414×896@2 = iPhone 11 CSS viewport
const label = opt('--label', mobile ? 'iphone11-emulated-414x896@2' : 'desktop-1440x900@1');
const uncapped = !flag('--vsync');   // default: rAF NOT capped (headless Chrome otherwise caps rAF at 30 Hz: an empty page gives p50 33.3 ms), so frame intervals show real capacity
const url = `${base}${base.includes('?') ? '&' : '?'}debug=1`;

const HOOK = `
  window.__nx = { t0: performance.timeOrigin, firstDraw: null, loadedAt: null, link: { n: 0, ms: 0 }, use: { n: 0, ms: 0 }, long: [] };
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__nx.long.push({ t: Math.round(e.startTime), d: Math.round(e.duration) }); }).observe({ entryTypes: ['longtask'] }); } catch {}
  const P = WebGL2RenderingContext.prototype, seen = new WeakSet();
  const wrap = (name, fn) => { const o = P[name]; P[name] = function (...a) { return fn.call(this, o, a); }; };
  for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) wrap(n, function (o, a) { if (window.__nx.firstDraw == null) window.__nx.firstDraw = performance.now(); return o.apply(this, a); });
  wrap('linkProgram', function (o, a) { const t = performance.now(); const r = o.apply(this, a); window.__nx.link.n++; window.__nx.link.ms += performance.now() - t; return r; });
  wrap('getProgramParameter', function (o, a) { const t = performance.now(); const r = o.apply(this, a); window.__nx.link.ms += performance.now() - t; return r; });
  wrap('useProgram', function (o, a) { const p = a[0]; const t = performance.now(); const r = o.apply(this, a); if (p && !seen.has(p)) { seen.add(p); window.__nx.use.n++; window.__nx.use.ms += performance.now() - t; } return r; });
  const poll = setInterval(() => { if (window.__iacovone?.state?.().loaded) { window.__nx.loadedAt = performance.now(); clearInterval(poll); } }, 25);
`;
const classify = u => { const p = new URL(u).pathname.toLowerCase(); if (p.endsWith('.glb') || p.endsWith('.gltf')) return 'glb'; if (/\.(m?js)$/.test(p)) return 'js'; if (p.endsWith('.css')) return 'css'; if (p.endsWith('.wasm')) return 'wasm'; if (/\.(woff2?|ttf)$/.test(p)) return 'font'; if (/\.(png|jpe?g|webp|ktx2|hdr|exr|avif)$/.test(p)) return 'texture'; if (p.endsWith('.json')) return 'json'; if (p.endsWith('.html') || p.endsWith('/')) return 'html'; return 'other'; };
const pct = (v, p) => { if (!v.length) return null; const s = [...v].sort((a, b) => a - b); return +s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))].toFixed(2); };
const median = v => pct(v, 0.5);

async function netSummary(page, from) {
  const ev = page.events.slice(from), reqs = new Map();
  for (const e of ev) {
    const p = e.params;
    if (e.method === 'Network.requestWillBeSent') reqs.set(p.requestId, { url: p.request.url, fromCache: false, bytes: 0, t: p.timestamp });
    else if (e.method === 'Network.responseReceived' && reqs.has(p.requestId)) { const r = reqs.get(p.requestId); r.fromCache = !!(p.response.fromDiskCache || p.response.fromPrefetchCache); r.status = p.response.status; }
    else if (e.method === 'Network.loadingFinished' && reqs.has(p.requestId)) reqs.get(p.requestId).bytes = p.encodedDataLength;
  }
  const byType = {}; let total = 0, count = 0, cached = 0;
  for (const r of reqs.values()) { if (!/^https?:/.test(r.url)) continue; const k = classify(r.url); const b = r.fromCache ? 0 : r.bytes; byType[k] ??= { n: 0, transferred: 0, fromCache: 0 }; byType[k].n++; byType[k].transferred += b; if (r.fromCache) { byType[k].fromCache++; cached++; } total += b; count++; }
  return { requests: count, servedFromCache: cached, transferredBytes: total, byType };
}
async function resourceSizes(page) {
  return page.evaluate(`performance.getEntriesByType('resource').map(r => ({ url: r.name, enc: r.encodedBodySize, dec: r.decodedBodySize, xfer: r.transferSize, start: Math.round(r.startTime), end: Math.round(r.responseEnd) }))`);
}
async function waitFor(page, expr, ms = 60000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(expr)) return true; await sleep(100); } return false; }

async function oneRun(runIndex) {
  const page = await launch({ width: W, height: H, dpr: DPR, mobile, extraFlags: uncapped ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [] });
  await page.send('Network.enable'); await page.send('Page.addScriptToEvaluateOnNewDocument', { source: HOOK });
  const result = { run: runIndex, loadavgBefore: loadavg().map(v => +v.toFixed(2)) };
  for (const cache of ['cold', 'warm']) {
    const from = page.events.length; await page.send('Page.navigate', { url });
    const ok = await waitFor(page, 'window.__nx?.loadedAt != null'); await sleep(1500);
    const m = await page.evaluate(`(() => { const n = window.__nx, nav = performance.getEntriesByType('navigation')[0], fcp = performance.getEntriesByName('first-contentful-paint')[0];
      return { loaded: n.loadedAt != null, domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd), loadEventMs: Math.round(nav.loadEventEnd), fcpMs: fcp ? Math.round(fcp.startTime) : null,
        firstDrawMs: n.firstDraw && Math.round(n.firstDraw), sceneLoadedMs: n.loadedAt && Math.round(n.loadedAt), glbLoadMs: window.__iacovone?.diagnostics?.().glbLoadMs ?? null,
        shaderLinkCalls: n.link.n, shaderLinkSyncMs: +n.link.ms.toFixed(1), firstUseProgramCalls: n.use.n, firstUseSyncMs: +n.use.ms.toFixed(1), longTasks: n.long.length, longTaskMs: n.long.reduce((t, x) => t + x.d, 0), longTaskMax: Math.max(0, ...n.long.map(x => x.d)) }; })()`);
    const net = await netSummary(page, from); const res = await resourceSizes(page);
    result[cache] = { ok, ...m, net, resourcesDecodedBytes: res.reduce((t, r) => t + (r.dec || 0), 0) };
    if (cache === 'cold') result.resources = res.map(r => ({ file: r.url.split('/').slice(3).join('/'), type: classify(r.url), enc: r.enc, dec: r.dec, startMs: r.start, endMs: r.end })).sort((a, b) => b.dec - a.dec);
  }
  // ── phase tour on the warm page ──
  await page.evaluate(`(() => { const a = window.__iacovone, r = a.renderer, orig = r.render.bind(r); window.__rec = { on: false, frames: [], last: 0 };
    r.render = (s, c) => { const t0 = performance.now(); orig(s, c); const t1 = performance.now(); if (window.__rec.on) { window.__rec.frames.push({ iv: window.__rec.last ? t0 - window.__rec.last : null, cpu: t1 - t0 }); window.__rec.last = t0; } };
    window.__rec.start = () => { window.__rec.frames = []; window.__rec.last = 0; window.__rec.longFrom = window.__nx.long.length; window.__rec.on = true; };
    window.__rec.stop = () => { window.__rec.on = false; return window.__rec.frames; }; return true; })()`);
  const settle = async (max = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < max) { if (!(await page.evaluate('window.__iacovone.state().travelling'))) break; await sleep(120); } await sleep(500); };
  await page.evaluate('window.__iacovone.skipIntro(); window.__iacovone.go("explore", { instant: true }); 0'); await settle();
  const snapshot = () => page.evaluate(`(() => { const a = window.__iacovone, i = a.renderer.info, d = a.diagnostics(); const tex = new Set(), geo = new Set(); let tb = 0, gb = 0;
    a.scene.traverse(o => { if (o.geometry && !geo.has(o.geometry)) { geo.add(o.geometry); for (const at of Object.values(o.geometry.attributes)) gb += at.array?.byteLength ?? 0; gb += o.geometry.index?.array?.byteLength ?? 0; }
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []; for (const m of ms) for (const v of Object.values(m)) if (v && v.isTexture && !tex.has(v)) { tex.add(v); const im = v.image; const w = im?.width ?? im?.videoWidth ?? 0, h = im?.height ?? 0; tb += w * h * 4 * (v.generateMipmaps || v.minFilter >= 1004 ? 1.33 : 1); } if (o.isInstancedMesh) gb += o.instanceMatrix.array.byteLength + (o.instanceColor?.array.byteLength ?? 0); });
    const c = a.renderer.domElement, rt = c.width * c.height * 4 * 2;
    return { draw: i.render.calls, tri: i.render.triangles, programs: i.programs?.length ?? null, geometries: i.memory.geometries, textures: i.memory.textures, dpr: d.dpr, profile: d.profile, canvas: [c.width, c.height],
      heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null, gpuEstimateMB: +((tb + gb + rt) / 1048576).toFixed(1), gpuEstimateNote: 'textures(w*h*4*mip)+geometry+instances+colour/depth; excludes shadow/post targets' }; })()`);
  const summarise = frames => { const iv = frames.map(f => f.iv).filter(v => v != null && v < 1500), cpu = frames.map(f => f.cpu);
    return { frames: frames.length, p50: pct(iv, 0.5), p95: pct(iv, 0.95), p99: pct(iv, 0.99), max: iv.length ? +Math.max(...iv).toFixed(1) : null, stall50: iv.filter(v => v > 50).length, stall100: iv.filter(v => v > 100).length, stall200: iv.filter(v => v > 200).length, cpuP50: pct(cpu, 0.5), cpuP95: pct(cpu, 0.95), fpsMedian: iv.length ? +(1000 / pct(iv, 0.5)).toFixed(1) : null }; };
  const gpuCost = () => page.evaluate(`(() => { const a = window.__iacovone, gl = a.renderer.getContext(), px = new Uint8Array(4), t = []; for (let i = 0; i < 3; i++) a.renderer.render(a.scene, a.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    for (let i = 0; i < 12; i++) { const t0 = performance.now(); a.renderer.render(a.scene, a.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(performance.now() - t0); } t.sort((x, y) => x - y); return +t[6].toFixed(2); })()`);
  const phases = {}, record = async (name, driver) => {
    await page.evaluate('window.__rec.start()'); const dur = await driver(); const frames = await page.evaluate('window.__rec.stop()'); const lt = await page.evaluate('window.__nx.long.slice(window.__rec.longFrom).map(x => x.d)');
    await settle(); const snap = await snapshot(); const cost = await gpuCost();
    phases[name] = { motion: { ...summarise(frames), durationMs: dur, longTasks: lt.length, longTaskMax: Math.max(0, ...lt) }, syncFrameMs: cost, ...snap };
  };
  const flight = call => async () => { const t0 = Date.now(); await page.evaluate(call); await sleep(200); await settle(20000); return Date.now() - t0; };
  const orbit = async () => { await page.evaluate(`window.__orbit = { stop: false }; (() => { const a = window.__iacovone, c = a.controls; const loop = () => { if (window.__orbit.stop) return; const p = a.camera.position.clone().sub(c.target), th = 0.012, x = p.x * Math.cos(th) - p.z * Math.sin(th), z = p.x * Math.sin(th) + p.z * Math.cos(th); a.camera.position.set(c.target.x + x, a.camera.position.y, c.target.z + z); c.update(); c.dispatchEvent({ type: 'change' }); requestAnimationFrame(loop); }; requestAnimationFrame(loop); })(); 0`);
    await sleep(seconds * 1000); await page.evaluate('window.__orbit.stop = true; 0'); return seconds * 1000; };
  await page.evaluate('window.__rec.start()'); await sleep(2500); const idleFrames = (await page.evaluate('window.__rec.stop()')).length;
  await record('1_panorama_orbit', orbit);
  await record('2_zoom_sector', flight('window.__iacovone.go("sector", { sector: "west" }); 0'));
  await record('3_selection_seatmap', flight('window.__iacovone.go("seats", { sector: "west", view: "map" }); 0'));
  await record('4_seat_view', flight('window.__iacovone.go("seats", { sector: "west", view: "preview" }); 0'));
  await record('5_seat_change', async () => { const t0 = Date.now(); await page.evaluate(`(() => { const a = window.__iacovone, s = a.seats(), cur = a.state().seat, list = s.seats ?? s; const i = list.findIndex(x => x.id === cur); const nxt = s.neighbour ? s.neighbour(list[i], 3) : list[i + 3]; a.switchPreviewSeat(nxt); return nxt.id; })()`); await sleep(200); await settle(15000); return Date.now() - t0; });
  await record('6_return_panorama', flight('window.__iacovone.go("explore", {}); 0'));
  await record('7_night', async () => { await page.evaluate('window.__iacovone.setTod(1); 0'); await sleep(1800); return 1800; });
  await page.evaluate('window.__iacovone.setTod(0); 0'); await sleep(600);
  // ── picking: what R3 does on a tap = THREE.Raycaster over every instanced seat mesh (CPU, O(instances)) ──
  const picking = {};
  for (const [name, call] of [['overview', 'go("explore", { instant: true })'], ['sector_map', 'go("seats", { sector: "west", view: "map", instant: true })'], ['seat_view', 'go("seats", { sector: "west", view: "preview", instant: true })']]) {
    await page.evaluate(`(() => { const a = window.__iacovone; a.${call}; a.snap?.(); return 1; })()`); await sleep(1200);
    picking[name] = await page.evaluate(`(() => { const a = window.__iacovone, T = a.THREE, rc = new T.Raycaster(), ptr = new T.Vector2(), bodies = a.seats().bodies.filter(m => m.visible && m.count > 0), t = [], hits = [];
      const inst = bodies.reduce((s, m) => s + m.count, 0); for (let i = 0; i < 60; i++) { const x = (i % 10) / 10 * 1.6 - 0.8 + 0.05, y = Math.floor(i / 10) / 6 * 1.2 - 0.6; ptr.set(x, y); rc.setFromCamera(ptr, a.camera); const t0 = performance.now(); const h = rc.intersectObjects(bodies, false); t.push(performance.now() - t0); hits.push(h.length ? 1 : 0); }
      return { visibleInstancedMeshes: bodies.length, visibleInstances: inst, samples: t.length, p50: +[...t].sort((a, b) => a - b)[30].toFixed(2), p95: +[...t].sort((a, b) => a - b)[57].toFixed(2), max: +Math.max(...t).toFixed(2), hitRate: +(hits.reduce((a, b) => a + b, 0) / hits.length).toFixed(2) }; })()`);
  }
  result.idleFramesIn2_5s = idleFrames; result.phases = phases; result.picking = picking; result.loadavgAfter = loadavg().map(v => +v.toFixed(2));
  result.environment = await page.evaluate(`(() => { const c = document.createElement('canvas'), gl = c.getContext('webgl2'), e = gl && gl.getExtension('WEBGL_debug_renderer_info'); return { gpu: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : null, ua: navigator.userAgent, cores: navigator.hardwareConcurrency, viewport: [innerWidth, innerHeight], dpr: devicePixelRatio }; })()`);
  await page.close(); return result;
}

const all = []; for (let i = 1; i <= runs; i++) { console.log(`run ${i}/${runs} …`); all.push(await oneRun(i)); const r = all.at(-1); console.log(' cold: first draw', r.cold.firstDrawMs, 'loaded', r.cold.sceneLoadedMs, 'xfer', (r.cold.net.transferredBytes / 1e6).toFixed(2), 'MB | warm: loaded', r.warm.sceneLoadedMs, 'xfer', (r.warm.net.transferredBytes / 1e6).toFixed(2), 'MB'); }
const report = { schema: 'iacovone-nx0-baseline/1', label, url: base, date: new Date().toISOString(), emulated: { viewport: [W, H], dpr: DPR, mobile },
  uncappedRaf: uncapped, honesty: 'Headless Chrome on the real Apple M1 GPU (ANGLE/Metal). Mobile = emulated viewport/DPR/touch only; no physical phone measured. gpuEstimate is a model (STIMATO). Bytes: server mimics GitHub Pages (gzip for text only, max-age=600).', runs: all };
await mkdir(dirname(out), { recursive: true }); await writeFile(out, JSON.stringify(report, null, 2)); console.log('wrote', out);
