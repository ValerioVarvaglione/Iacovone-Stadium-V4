// V9 per-phase performance baseline (headless Chrome driven over CDP; the GPU / backend actually used is recorded in every report).
// Usage: node --experimental-websocket scripts/v9/perf-baseline.mjs <baseUrl> <outJson> [--mobile] [--label name] [--quality LOW|MEDIUM|HIGH|ULTRA|AUTO] [--seconds 4]
//
// What is measured per phase
//   motion : real frame intervals (wall clock between two renderer.render calls) while the camera really moves (flight or orbit) -> P50 / P95 / P99 / max, frames, long tasks
//   static : synchronous cost of one frame (render + readPixels fence), median of 12, with the scene at rest (includes shadow pass only if the app would re-render it)
//   both   : draw calls, triangles, geometries, textures, DPR, canvas size, JS heap (precise memory info)
// HONESTY: the numbers come from the machine and GPU listed in `environment` (see `gpu`), at the emulated viewport/DPR. They are NOT phone measurements.
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { launch, waitLoaded, sleep } from './cdp.mjs';

const args = process.argv.slice(2); const flag = name => args.includes(name); const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const [base, outArg] = args; const out = resolve(outArg ?? '../../docs/v9/perf/baseline.json');
const mobile = flag('--mobile'), label = opt('--label', mobile ? 'mobile-390x844@2' : 'desktop-1440x900@1'), quality = opt('--quality', ''), seconds = Number(opt('--seconds', 4));
const [w, h, dpr] = mobile ? [390, 844, 2] : [1440, 900, 1];
const sep = base.includes('?') ? '&' : '?';
const url = `${base}${sep}intro=0&debug=1${quality ? `&quality=${quality}` : ''}`;
const port = 9610 + (mobile ? 1 : 0);

const page = await launch({ port, width: w, height: h, dpr, mobile });
await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__perf = { long: [], marks: {} };
  try { new PerformanceObserver(list => { for (const e of list.getEntries()) window.__perf.long.push({ t: Math.round(e.startTime), d: Math.round(e.duration) }); }).observe({ entryTypes: ['longtask'] }); } catch (e) {}
  window.__perf.marks.nav = performance.now();
` });
const navStart = Date.now();
await page.send('Page.navigate', { url });
const loadMs = await waitLoaded(page);
await sleep(2500);

const environment = await page.evaluate(`(async () => {
  const c = document.createElement('canvas'), gl = c.getContext('webgl2'), e = gl && gl.getExtension('WEBGL_debug_renderer_info');
  const res = performance.getEntriesByType('resource').filter(r => /\\.glb|\\.js|\\.css|\\.jpg|\\.png|\\.woff2|\\.hdr/.test(r.name));
  const glb = res.find(r => /iacovone-v4-professional-web\\.glb/.test(r.name));
  return { userAgent: navigator.userAgent, gpu: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : null, hardwareConcurrency: navigator.hardwareConcurrency, deviceMemory: navigator.deviceMemory ?? null,
    viewport: [innerWidth, innerHeight], devicePixelRatio, glbTransferBytes: glb ? glb.transferSize || glb.encodedBodySize : null, glbDecodedBytes: glb ? glb.decodedBodySize : null,
    resources: { count: res.length, bytes: res.reduce((t, r) => t + (r.transferSize || r.encodedBodySize || 0), 0) },
    firstFrameMs: window.__iacovone.diagnostics().glbLoadMs };
})()`);

// recorder: hook renderer.render once
await page.evaluate(`(() => {
  const a = window.__iacovone, r = a.renderer, orig = r.render.bind(r); window.__rec = { on: false, frames: [], last: 0 };
  r.render = (s, c) => { const t0 = performance.now(); orig(s, c); const t1 = performance.now(); if (window.__rec.on) { window.__rec.frames.push({ interval: window.__rec.last ? t0 - window.__rec.last : null, cpu: t1 - t0 }); } window.__rec.last = t0; };
  window.__rec.start = () => { window.__rec.frames = []; window.__rec.last = 0; window.__rec.longFrom = window.__perf.long.length; window.__rec.on = true; };
  window.__rec.stop = () => { window.__rec.on = false; return window.__rec.frames; };
  return true; })()`);

const pct = (values, p) => { if (!values.length) return null; const s = [...values].sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))].toFixed(2); };
const summarise = frames => {
  const iv = frames.map(f => f.interval).filter(v => v != null && v < 1000), cpu = frames.map(f => f.cpu);
  return { frames: frames.length, p50: pct(iv, 0.5), p95: pct(iv, 0.95), p99: pct(iv, 0.99), max: iv.length ? +Math.max(...iv).toFixed(1) : null, cpuP50: pct(cpu, 0.5), cpuP95: pct(cpu, 0.95), fpsMedian: pct(iv, 0.5) ? +(1000 / pct(iv, 0.5)).toFixed(1) : null };
};
const snapshot = () => page.evaluate(`(() => { const a = window.__iacovone, i = a.renderer.info, d = a.diagnostics(), s = a.state();
  return { draw: i.render.calls, tri: i.render.triangles, lines: i.render.lines, points: i.render.points, geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs?.length ?? null,
    dpr: d.dpr, profile: d.profile, seatLevels: d.seatLevels, canvas: [a.renderer.domElement.width, a.renderer.domElement.height], heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null, step: s.step, camera: s.camera }; })()`);
const staticCost = () => page.evaluate(`(() => { const a = window.__iacovone, gl = a.renderer.getContext(), px = new Uint8Array(4), t = [];
  for (let i = 0; i < 3; i++) a.renderer.render(a.scene, a.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  for (let i = 0; i < 12; i++) { const t0 = performance.now(); a.renderer.render(a.scene, a.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(performance.now() - t0); }
  t.sort((x, y) => x - y); return { median: +t[6].toFixed(2), min: +t[0].toFixed(2), max: +t[11].toFixed(2) }; })()`);
const settle = async (max = 12000) => { const t0 = Date.now(); while (Date.now() - t0 < max) { if (!(await page.evaluate('window.__iacovone.state().travelling'))) break; await sleep(150); } await sleep(700); };
const longTasks = () => page.evaluate('window.__perf.long.slice(window.__rec.longFrom ?? 0)');

const phases = []; const record = async (name, description, driver, { motion = true } = {}) => {
  await page.evaluate('window.__rec.start()');
  const flightMs = await driver();
  const frames = await page.evaluate('window.__rec.stop()'); const tasks = await longTasks();
  await settle(); const snap = await snapshot(); const stat = await staticCost();
  phases.push({ phase: name, description, motion: motion ? { ...summarise(frames), durationMs: flightMs, longTasks: tasks.length, longTaskMsTotal: tasks.reduce((t, x) => t + x.d, 0) } : null, static: stat, ...snap });
  console.log(name.padEnd(20), JSON.stringify({ motion: phases.at(-1).motion && { p50: phases.at(-1).motion.p50, p95: phases.at(-1).motion.p95, p99: phases.at(-1).motion.p99, frames: phases.at(-1).motion.frames }, static: stat.median, draw: snap.draw, tri: snap.tri }));
};
const flight = (call) => async () => { const t0 = Date.now(); await page.evaluate(call); await sleep(250); await settle(20000); return Date.now() - t0; };
const orbit = async () => {                              // the camera really orbits the stadium for `seconds`, one control change per rAF (what a user dragging does)
  await page.evaluate(`window.__orbit = { stop: false }; (() => { const a = window.__iacovone, c = a.controls; const loop = () => { if (window.__orbit.stop) return; const p = a.camera.position.clone().sub(c.target); const th = 0.012; const x = p.x * Math.cos(th) - p.z * Math.sin(th), z = p.x * Math.sin(th) + p.z * Math.cos(th); a.camera.position.set(c.target.x + x, a.camera.position.y, c.target.z + z); c.update(); c.dispatchEvent({ type: 'change' }); requestAnimationFrame(loop); }; requestAnimationFrame(loop); })(); 0`);
  await sleep(seconds * 1000); await page.evaluate('window.__orbit.stop = true; 0'); return seconds * 1000;
};

await page.evaluate('window.__iacovone.skipIntro(); window.__iacovone.go("explore", { instant: true }); 0'); await settle();
// idle render-on-demand check: frames drawn over 3 s at rest
await page.evaluate('window.__rec.start()'); await sleep(3000); const idle = await page.evaluate('window.__rec.stop().length');
await record('explore-hero', 'Esterno: hero cinematica a riposo + 2 s di movimento libero', async () => { await sleep(300); return orbit(); });
await record('orbit', 'Esterno: orbita continua attorno allo stadio', orbit);
await record('sector-choice', 'Scelta settore: volo da esterno a vista settori', flight('window.__iacovone.go("sector", {}); 0'));
await record('sector-focus', 'Settore selezionato (Tribuna Ovest): volo e anello', flight('window.__iacovone.go("sector", { sector: "west" }); 0'));
await record('area-seatmap', 'Mappa posti: volo alla vista area/posti (mosaico, istanze)', flight('window.__iacovone.go("seats", { sector: "west", view: "map" }); 0'));
await record('seat-flight', 'Volo verso l\'anteprima immersiva', flight('window.__iacovone.go("seats", { sector: "west", view: "preview" }); 0'));
await record('immersive', 'Anteprima immersiva a riposo (rotazione a 360°)', async () => { await page.evaluate(`(() => { const a = window.__iacovone; window.__orbit = { stop: false }; const c = a.controls; const loop = () => { if (window.__orbit.stop) return; const p = c.target.clone().sub(a.camera.position); const th = 0.01; const x = p.x * Math.cos(th) - p.z * Math.sin(th), z = p.x * Math.sin(th) + p.z * Math.cos(th); c.target.set(a.camera.position.x + x, c.target.y, a.camera.position.z + z); c.update(); c.dispatchEvent({ type: 'change' }); requestAnimationFrame(loop); }; requestAnimationFrame(loop); })(); 0`); await sleep(seconds * 1000); await page.evaluate('window.__orbit.stop = true; 0'); return seconds * 1000; });
await record('night-immersive', 'Notte nell\'anteprima immersiva', async () => { await page.evaluate('window.__iacovone.setTod(1); 0'); await sleep(1800); return 1800; });
await page.evaluate('window.__iacovone.setTod(0); 0'); await sleep(800);
await record('return-explore', 'Ritorno all\'esterno', flight('window.__iacovone.go("explore", {}); 0'));
await record('night-explore', 'Notte all\'esterno (hero)', async () => { await page.evaluate('window.__iacovone.setTod(1); 0'); await sleep(1800); return 1800; });
await page.evaluate('window.__iacovone.setTod(0); 0');

const report = { schema: 'iacovone-perf-baseline/1', label, url: base, quality: quality || 'default', date: new Date().toISOString(), emulated: { viewport: [w, h], dpr, mobile },
  note: 'Measured in headless Chrome on the machine/GPU below. Mobile = emulated viewport, DPR and touch only: it is NOT a phone GPU/CPU measurement.',
  environment, loadMs, idleFramesIn3s: idle, phases };
await mkdir(dirname(out), { recursive: true }); await writeFile(out, JSON.stringify(report, null, 2));
console.log('wrote', out); await page.close();
