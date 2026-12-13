// NX benchmark of the Next Experience prototype with the SAME method as baseline-r3.mjs (cold+warm, uncapped rAF, CDP byte accounting, phase tour): load cost, byte accounting and per-phase frame pacing.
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
const url = base;

const HOOK = `
  window.__bx = { t0: performance.timeOrigin, firstDraw: null, loadedAt: null, link: { n: 0, ms: 0 }, use: { n: 0, ms: 0 }, long: [] };
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__bx.long.push({ t: Math.round(e.startTime), d: Math.round(e.duration) }); }).observe({ entryTypes: ['longtask'] }); } catch {}
  const P = WebGL2RenderingContext.prototype, seen = new WeakSet();
  const wrap = (name, fn) => { const o = P[name]; P[name] = function (...a) { return fn.call(this, o, a); }; };
  for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) wrap(n, function (o, a) { if (window.__bx.firstDraw == null) window.__bx.firstDraw = performance.now(); return o.apply(this, a); });
  wrap('linkProgram', function (o, a) { const t = performance.now(); const r = o.apply(this, a); window.__bx.link.n++; window.__bx.link.ms += performance.now() - t; return r; });
  wrap('getProgramParameter', function (o, a) { const t = performance.now(); const r = o.apply(this, a); window.__bx.link.ms += performance.now() - t; return r; });
  wrap('useProgram', function (o, a) { const p = a[0]; const t = performance.now(); const r = o.apply(this, a); if (p && !seen.has(p)) { seen.add(p); window.__bx.use.n++; window.__bx.use.ms += performance.now() - t; } return r; });
  const poll = setInterval(() => { const n = window.__nx; if (n?.firstFrameAt && !window.__bx.firstFrameAt) window.__bx.firstFrameAt = performance.now(); if (n?.ready) { window.__bx.loadedAt = performance.now(); clearInterval(poll); } }, 20);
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
    const ok = await waitFor(page, 'window.__bx?.loadedAt != null'); await waitFor(page, '!!window.__nx?.fullyLoadedAt || window.__nx?.modelStats?.meshes > 400', 20000); await sleep(1500);
    const m = await page.evaluate(`(() => { const n = window.__bx, nav = performance.getEntriesByType('navigation')[0], fcp = performance.getEntriesByName('first-contentful-paint')[0];
      return { loaded: n.loadedAt != null, domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd), loadEventMs: Math.round(nav.loadEventEnd), fcpMs: fcp ? Math.round(fcp.startTime) : null,
        firstDrawMs: n.firstDraw && Math.round(n.firstDraw), sceneLoadedMs: n.loadedAt && Math.round(n.loadedAt), firstFrameMs: n.firstFrameAt && Math.round(n.firstFrameAt), nxReadyAtMs: Math.round(window.__nx.readyAt), nxFullyLoadedMs: Math.round(window.__nx.fullyLoadedAt || 0), nxFirstFrameAtMs: Math.round(window.__nx.firstFrameAt),
        shaderLinkCalls: n.link.n, shaderLinkSyncMs: +n.link.ms.toFixed(1), firstUseProgramCalls: n.use.n, firstUseSyncMs: +n.use.ms.toFixed(1), longTasks: n.long.length, longTaskMs: n.long.reduce((t, x) => t + x.d, 0), longTaskMax: Math.max(0, ...n.long.map(x => x.d)) }; })()`);
    const net = await netSummary(page, from); const res = await resourceSizes(page);
    result[cache] = { ok, ...m, criticalBytesBeforeReady: res.filter(r => r.end <= m.nxReadyAtMs + 30).reduce((t, r) => t + (r.enc || 0), 0), net, resourcesDecodedBytes: res.reduce((t, r) => t + (r.dec || 0), 0) };
    if (cache === 'cold') result.resources = res.map(r => ({ file: r.url.split('/').slice(3).join('/'), type: classify(r.url), enc: r.enc, dec: r.dec, startMs: r.start, endMs: r.end })).sort((a, b) => b.dec - a.dec);
  }
  // ── phase tour on the warm page (same phases as R3 baseline; "night" phase N/A: NX has no day/night switch yet) ──
  const SEAT = 'L-10-0030';
  const settle = async (max = 15000) => { const t0 = Date.now(); await sleep(150); while (Date.now() - t0 < max) { if (!(await page.evaluate('window.__nx.nxCam.flying'))) break; await sleep(120); } await sleep(500); };
  await page.evaluate(`(() => { const n = window.__nx; n.rec.start = () => { n.rec.frames = []; n.rec.last = 0; window.__bx.longFrom = window.__bx.long.length; n.rec.on = true; }; n.rec.stop = () => { n.rec.on = false; return n.rec.frames; }; return 1; })()`);
  const snapshot = () => page.evaluate(`(() => { const nx = window.__nx, i = nx.renderer.info, tex = new Set(), geo = new Set(); let tb = 0, gb = 0;
    nx.scene.traverse(o => { if (o.geometry && !geo.has(o.geometry)) { geo.add(o.geometry); for (const at of Object.values(o.geometry.attributes)) gb += at.array?.byteLength ?? 0; gb += o.geometry.index?.array?.byteLength ?? 0; }
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []; for (const m of ms) for (const v of Object.values(m)) if (v && v.isTexture && !tex.has(v)) { tex.add(v); const im = v.image; const w = im?.width ?? 0, h = im?.height ?? 0; tb += w * h * 4 * (v.generateMipmaps || v.minFilter >= 1004 ? 1.33 : 1); } if (o.isInstancedMesh) gb += o.instanceMatrix.array.byteLength + (o.instanceColor?.array.byteLength ?? 0); });
    const c = nx.renderer.domElement, rt = c.width * c.height * 4 * 2; const inf = nx.info();
    return { draw: inf.draw, tri: inf.tri, programs: i.programs?.length ?? null, geometries: i.memory.geometries, textures: i.memory.textures, dpr: inf.dpr, profile: nx.profile.name, canvas: [c.width, c.height], seatChunks: inf.seats,
      heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null, gpuEstimateMB: +((tb + gb + rt) / 1048576).toFixed(1), gpuEstimateNote: 'textures+geometry+instances+colour/depth (single target); excludes MSAA/bloom targets' }; })()`);
  const summarise = frames => { const iv = frames.filter(f => !f.settle).map(f => f.iv).filter(v => v != null && v < 1500)   /* the settle frame (sharp frame 300 ms after the last movement) is on-demand by design, not a stall */, cpu = frames.map(f => f.cpu);
    return { frames: frames.length, p50: pct(iv, 0.5), p95: pct(iv, 0.95), p99: pct(iv, 0.99), max: iv.length ? +Math.max(...iv).toFixed(1) : null, stall50: iv.filter(v => v > 50).length, stall100: iv.filter(v => v > 100).length, stall200: iv.filter(v => v > 200).length, cpuP50: pct(cpu, 0.5), cpuP95: pct(cpu, 0.95), fpsMedian: iv.length ? +(1000 / pct(iv, 0.5)).toFixed(1) : null }; };
  const gpuCost1 = () => page.evaluate(`(() => { const nx = window.__nx, gl = nx.renderer.getContext(), px = new Uint8Array(4), t = []; for (let i = 0; i < 3; i++) nx.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    for (let i = 0; i < 12; i++) { const t0 = performance.now(); nx.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(performance.now() - t0); } t.sort((x, y) => x - y); return +t[6].toFixed(2); })()`);
  const gpuCost = async () => { const settled = await gpuCost1(); const hadAA = await page.evaluate('window.__nx.profile.msaa'); if (hadAA) await page.evaluate('window.__nx.dbg.setSamples(0); 0'); const moving = await gpuCost1(); if (hadAA) await page.evaluate(`window.__nx.dbg.setSamples(${hadAA}); 0`); return { moving, settled }; };
  const phases = {}, record = async (name, driver) => {
    await page.evaluate('window.__nx.rec.start()'); const dur = await driver(); const frames = await page.evaluate('window.__nx.rec.stop()'); const lt = await page.evaluate('window.__bx.long.slice(window.__bx.longFrom).map(x => x.d)');
    await settle(); const snap = await snapshot(); const cost = await gpuCost();
    phases[name] = { motion: { ...summarise(frames), durationMs: dur, longTasks: lt.length, longTaskMax: Math.max(0, ...lt) }, syncFrameMs: cost.moving, syncFrameSettledMs: cost.settled, ...snap };
  };
  const idx = await page.evaluate(`window.__nx.store.indexOf('${SEAT}')`);
  const flight = call => async () => { const t0 = Date.now(); await page.evaluate(call); await settle(20000); return Date.now() - t0; };
  const orbit = async () => { await page.evaluate(`window.__nx.dbg.setSamples(0); window.__nx.rec.keepAll = true; window.__orbit = { stop: false }; (() => { const nx = window.__nx, cam = nx.camera, c = nx.nxCam.controls; const loop = () => { if (window.__orbit.stop) return; const p = cam.position.clone().sub(c.target), th = 0.012, x = p.x * Math.cos(th) - p.z * Math.sin(th), z = p.x * Math.sin(th) + p.z * Math.cos(th); cam.position.set(c.target.x + x, cam.position.y, c.target.z + z); c.update(); nx.requestRender(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); })(); 0`);
    await sleep(seconds * 1000); await page.evaluate('window.__orbit.stop = true; window.__nx.rec.keepAll = false; 0'); return seconds * 1000; };
  await page.evaluate('window.__nx.rec.start()'); await sleep(2500); const idleFrames = (await page.evaluate('window.__nx.rec.stop()')).length;
  await record('1_panorama_orbit', orbit);
  await record('2_zoom_sector', flight(`window.__nx.focusSeat(${idx}, 30); 0`));
  await record('3_selection_seatmap', async () => { const t0 = Date.now(); await page.evaluate(`window.__nx.tapSeat(${idx}); window.__nx.tapSeat(window.__nx.store.nearInRow(${idx}, 1)); 0`); await sleep(400); return Date.now() - t0; });
  await record('4_seat_view', flight(`window.__nx.enterSeat(${idx}); 0`));
  await record('5_seat_change', flight('window.__nx.seatStep(0, 1); 0'));
  await record('6_return_panorama', flight('window.__nx.exitSeat(); 0'));
  // ── picking: the NX CPU picker through the real interaction layer, at three camera poses ──
  const picking = {};
  for (const [name, call] of [['overview', `window.__nx.nxCam.goHome({ instant: true })`], ['sector_map', `window.__nx.focusSeat(${idx}, 30)`], ['seat_view', `window.__nx.enterSeat(${idx})`]]) {
    await page.evaluate(`${call}; 0`); await settle(20000);
    picking[name] = await page.evaluate(`(() => { const nx = window.__nx, t = [], kinds = { seat: 0, zoom: 0, none: 0 }; const w = innerWidth, h = innerHeight; for (let i = 0; i < 120; i++) { const x = ((i * 0.618) % 1) * w, y = ((i * 0.7548) % 1) * h; const t0 = performance.now(); const r = nx.interaction.pick(x, y); t.push(performance.now() - t0); kinds[r.kind]++; }
      t.sort((a, b) => a - b); return { samples: t.length, p50: +t[60].toFixed(3), p95: +t[114].toFixed(3), max: +t[119].toFixed(3), kinds, note: 'includes occlusion raycast of best candidate against STRUCT/ROOF meshes' }; })()`);
  }
  result.idleFramesIn2_5s = idleFrames; result.phases = phases; result.picking = picking; result.loadavgAfter = loadavg().map(v => +v.toFixed(2));
  result.environment = await page.evaluate(`(() => { const c = document.createElement('canvas'), gl = c.getContext('webgl2'), e = gl && gl.getExtension('WEBGL_debug_renderer_info'); return { gpu: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : null, ua: navigator.userAgent, cores: navigator.hardwareConcurrency, viewport: [innerWidth, innerHeight], dpr: devicePixelRatio }; })()`);
  await page.close(); return result;
}

const all = []; for (let i = 1; i <= runs; i++) { console.log(`run ${i}/${runs} …`); all.push(await oneRun(i)); const r = all.at(-1); console.log(' cold: first draw', r.cold.firstDrawMs, 'loaded', r.cold.sceneLoadedMs, 'xfer', (r.cold.net.transferredBytes / 1e6).toFixed(2), 'MB | warm: loaded', r.warm.sceneLoadedMs, 'xfer', (r.warm.net.transferredBytes / 1e6).toFixed(2), 'MB'); }
const report = { schema: 'iacovone-nx-bench/1', label, url: base, date: new Date().toISOString(), emulated: { viewport: [W, H], dpr: DPR, mobile },
  uncappedRaf: uncapped, honesty: 'Headless Chrome on the real Apple M1 GPU (ANGLE/Metal). Mobile = emulated viewport/DPR/touch only; no physical phone measured. gpuEstimate is a model (STIMATO). Bytes: server mimics GitHub Pages (gzip for text only, max-age=600).', runs: all };
await mkdir(dirname(out), { recursive: true }); await writeFile(out, JSON.stringify(report, null, 2)); console.log('wrote', out);
