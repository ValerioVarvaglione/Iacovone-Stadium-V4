// V9 cinematic intro validation on a real-time run (headless Chrome, real Apple M1 GPU via ANGLE/Metal; mobile = emulated viewport/DPR/touch only).
// For the page loaded WITHOUT ?intro=0 it records: a screencast MP4 (VFR from real timestamps), stills at the first frame / quarter points / final pose,
// the frame pacing during the intro (the app's own rAF intervals AND the screencast cadence), and, when the build has introPlan(), the camera path analysis:
// stadium width as a fraction of the free area at every sampled pose, clearance above ground, and which urban objects (if any) block the line of sight to the stadium.
// Usage: node --experimental-websocket scripts/v9/intro-validate.mjs <baseUrl> <outDir> <tag> [--mobile]
import { mkdir, writeFile, mkdtemp } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { launch, sleep } from './cdp.mjs';
const args = process.argv.slice(2), mobile = args.includes('--mobile'); const [base, outArg, tag] = args.filter((a, i) => !a.startsWith('--') && !(i && (args[i - 1] === '--hold' || args[i - 1] === '--size'))); const out = resolve(outArg); await mkdir(out, { recursive: true });
const sizeArg = args.includes('--size') ? args[args.indexOf('--size') + 1].split('x').map(Number) : null;
const [w, h, dpr] = sizeArg ? [...sizeArg, mobile ? 2 : 1] : mobile ? [390, 844, 2] : [1440, 900, 1], label = sizeArg ? `${w}x${h}` : mobile ? 'mobile' : 'desktop';
const page = await launch({ port: 9650 + (mobile ? 1 : 0), width: w, height: h, dpr, mobile });
await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__intro = { frames: [], started: null, ended: null, tStart: null };
  const hook = setInterval(() => { const a = window.__iacovone; if (!a || !a.renderer) return; clearInterval(hook);
    const r = a.renderer, orig = r.render.bind(r);
    r.render = (s, c) => { orig(s, c); const st = a.state(); const t = performance.now();
      if (st.introDone && window.__intro.started === null) { window.__intro.started = t; }
      if (window.__intro.started !== null && window.__intro.ended === null) { window.__intro.frames.push({ t, p: c.position.toArray(), q: c.quaternion.toArray(), fov: c.fov, tgt: a.controls.target.toArray() }); if (!st.travelling && !st.intro && t - window.__intro.started > 300) window.__intro.ended = t; } };
  }, 2);
` });
const frames = [];
const pump = setInterval(() => { for (let i = page.events.length - 1; i >= 0; i--) { const m = page.events[i]; if (m.method === 'Page.screencastFrame') { frames.push({ t: m.params.metadata.timestamp, data: m.params.data }); page.send('Page.screencastFrameAck', { sessionId: m.params.sessionId }); page.events.splice(i, 1); } } }, 15);
await page.send('Page.startScreencast', { format: 'jpeg', quality: 82, maxWidth: mobile ? 780 : 1280, maxHeight: mobile ? 1688 : 800, everyNthFrame: 1 });
const t0 = Date.now();
await page.send('Page.navigate', { url: base });
let endedAt = null; for (let i = 0; i < 400; i++) { await sleep(50); const e = await page.evaluate('window.__intro && window.__intro.ended'); if (e) { endedAt = Date.now(); break; } }
const hold = args.includes('--hold') ? Number(args[args.indexOf('--hold') + 1]) : 1.8; await sleep(hold * 1000);
await page.send('Page.stopScreencast'); clearInterval(pump);
const trace = await page.evaluate('JSON.stringify(window.__intro)'); const intro = JSON.parse(trace);
const iv = intro.frames.map((f, i) => i ? f.t - intro.frames[i - 1].t : null).filter(v => v != null && v < 200);
const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s.length ? +s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))].toFixed(2) : null; };
const pacing = { frames: intro.frames.length, durationMs: intro.ended && intro.started ? Math.round(intro.ended - intro.started) : null, p50: pct(iv, 0.5), p95: pct(iv, 0.95), p99: pct(iv, 0.99), max: iv.length ? +Math.max(...iv).toFixed(1) : null, over25ms: iv.filter(v => v > 25).length, over33ms: iv.filter(v => v > 33.4).length };
// screencast cadence over the intro window
frames.sort((a, b) => a.t - b.t);
const appReport = await page.evaluate('window.__iacovone.introReport ? window.__iacovone.introReport() : null');
const result = { schema: 'iacovone-intro-validation/1', tag, label, url: base, date: new Date().toISOString(), emulated: { viewport: [w, h], dpr, mobile }, gpu: await page.evaluate(`(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : null; })()`), pacing, appReport, screencastFrames: frames.length };

// path analysis (only for builds that expose introPlan)
const analysis = await page.evaluate(`(() => {
  const a = window.__iacovone, THREE = a.THREE; if (!a.introPlan) return null;
  const f = JSON.parse(JSON.stringify(window.__intro.frames)); const stadiumNames = /^(FACADE_|ROOF_|TRUSS_|BASE_V51|SIGN_|DETAIL_|TERRACE_|SEAT|STRUCT_|ARCH_|BOWL_|STAND_|LED_|FLOOD)/;
  const box = new THREE.Box3(); a.scene.updateMatrixWorld(true);
  a.scene.traverse(o => { if (o.isMesh && /^(FACADE_|ROOF_|TRUSS_|BASE_V51)/.test(o.name)) box.expandByObject(o); });
  const corners = []; for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(new THREE.Vector3(x, y, z));
  const rectOf = sel => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? r : null; };
  const W = innerWidth, H = innerHeight, panel = rectOf('.sheet'), bar = rectOf('.appbar');
  const free = ${mobile} ? { x0: 0, x1: W, y0: bar ? bar.bottom : 0, y1: panel ? panel.top : H } : { x0: panel ? panel.right : 0, x1: W, y0: bar ? bar.bottom : 0, y1: H };
  const cam = new THREE.PerspectiveCamera(36, W / H, 1, 3000), ray = new THREE.Raycaster(), samples = [];
  const aim = [[0, 6, 0], [0, 6, -50], [0, 6, 50], [60, 6, 0], [-60, 6, 0], [0, 28, -75], [0, 28, 75], [95, 20, 0], [-95, 20, 0]].map(p => new THREE.Vector3(...p));
  const pick = Array.from({ length: 25 }, (_, i) => Math.round(i * (f.length - 1) / 24));
  let minY = 1e9, widthMin = 1, widthMax = 0, blockers = {}, offscreen = 0;
  for (const i of pick) {
    const s = f[i]; cam.fov = s.fov; cam.updateProjectionMatrix(); cam.position.fromArray(s.p); cam.quaternion.fromArray(s.q); cam.updateMatrixWorld(true);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const c of corners) { const p = c.clone().project(cam); const px = (p.x + 1) / 2 * W, py = (1 - p.y) / 2 * H; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
    const inside = x0 >= 0 && x1 <= W && y0 >= 0 && y1 <= H; if (!inside) offscreen++;
    const frac = (x1 - x0) / (free.x1 - free.x0); widthMin = Math.min(widthMin, frac); widthMax = Math.max(widthMax, frac);
    let blocked = [];
    for (const t of aim) { ray.set(cam.position, t.clone().sub(cam.position).normalize()); ray.far = cam.position.distanceTo(t); const hit = ray.intersectObjects(a.scene.children, true).find(h => h.object.isMesh && h.object.visible && !h.object.material?.transparent && h.object.name !== '' ); if (hit && !stadiumNames.test(hit.object.name) && !/^(ENV_pitch|PITCH|GRASS|FIELD)/i.test(hit.object.name)) blocked.push(hit.object.name); }
    for (const n of blocked) blockers[n] = (blockers[n] || 0) + 1;
    samples.push({ i, u: +(i / (f.length - 1)).toFixed(2), pos: s.p.map(v => +v.toFixed(0)), widthFrac: +frac.toFixed(2), stadiumInsideViewport: inside, blockedRays: blocked.length });
  }
  for (const s of f) minY = Math.min(minY, s.p[1]);
  const hdist = f.map(s => Math.hypot(s.p[0], s.p[2]));
  // smoothness: speed of the camera between frames (m/s) and its peak acceleration, from the real timestamps
  const speeds = []; for (let i = 1; i < f.length; i++) { const dt = (f[i].t - f[i - 1].t) / 1000; if (dt > 0.008 && dt < 0.2) speeds.push({ t: f[i].t, v: new THREE.Vector3().fromArray(f[i].p).distanceTo(new THREE.Vector3().fromArray(f[i - 1].p)) / dt }); }
  let maxAcc = 0; for (let i = 6; i < speeds.length; i++) { const dt = (speeds[i].t - speeds[i - 6].t) / 1000; if (dt > 0) maxAcc = Math.max(maxAcc, Math.abs(speeds[i].v - speeds[i - 6].v) / dt); }
  const peak = Math.max(...speeds.map(s => s.v));
  return { free, startWidthFrac: samples[0].widthFrac, endWidthFrac: samples.at(-1).widthFrac, widthFracRange: [+widthMin.toFixed(2), +widthMax.toFixed(2)], stadiumFullyInsideViewportAtAllSamples: offscreen === 0, offscreenSamples: offscreen,
    minCameraHeightM: +minY.toFixed(1), distanceFromCentreM: { start: +hdist[0].toFixed(0), end: +hdist.at(-1).toFixed(0) }, peakSpeedMs: +peak.toFixed(1), peakAccelMs2: +maxAcc.toFixed(1), blockers, samples,
    pathTotalLengthM: +f.slice(1).reduce((t, s, i) => t + new THREE.Vector3().fromArray(s.p).distanceTo(new THREE.Vector3().fromArray(f[i].p)), 0).toFixed(0) };
})()`);
result.path = analysis;
result.pathFrames = intro.frames.map(f => ({ t: +(f.t - intro.started).toFixed(1), p: f.p.map(v => +v.toFixed(1)) }));

// deterministic still of the very first camera pose (loader already gone): the new plan's start pose, or the old build's fixed start pose
const startPose = await page.evaluate(`(() => { const a = window.__iacovone, c = a.camera, k = a.controls; let s;
  if (a.introPlan) { const p = a.introPlan().start; s = { p: p.position.toArray(), t: p.target.toArray(), fov: p.fov }; } else s = { p: [-430, 250, 430], t: [0, 0, 0], fov: 30 };
  c.position.fromArray(s.p); k.target.fromArray(s.t); c.fov = s.fov; c.updateProjectionMatrix(); c.lookAt(k.target); k.dispatchEvent({ type: 'change' }); return s; })()`);
await sleep(700); await page.shot(join(out, `${tag}-${label}-intro-first-frame.jpg`));
// stills at fixed fractions of the real intro, taken from the screencast by wall-clock proximity
const pageStart = await page.evaluate('performance.timeOrigin');
const secOf = ms => (pageStart + ms) / 1000;
const picks = intro.started ? { first: 0, q1: 0.25, q2: 0.5, q3: 0.75, final: 1 } : {};
const pickFrame = sec => frames.reduce((best, f) => (Math.abs(f.t - sec) < Math.abs(best.t - sec) ? f : best), frames[0]);
const dur = intro.ended && intro.started ? intro.ended - intro.started : 0;
for (const [name, u] of Object.entries(picks)) { if (!frames.length) break; const fr = pickFrame(secOf(intro.started + u * dur + (u === 1 ? 250 : 0))); await writeFile(join(out, `${tag}-${label}-intro-${name}.jpg`), Buffer.from(fr.data, 'base64')); }
// MP4 (variable frame rate preserved by per-frame durations)
if (frames.length > 2) {
  const work = await mkdtemp(join(tmpdir(), 'iacovone-intro-')); const list = [];
  for (let i = 0; i < frames.length; i++) { const name = `${String(i).padStart(5, '0')}.jpg`; await writeFile(join(work, name), Buffer.from(frames[i].data, 'base64')); list.push(`file '${name}'`, `duration ${Math.max(0.005, Math.min(0.5, (frames[i + 1]?.t ?? frames[i].t + 0.04) - frames[i].t)).toFixed(4)}`); }
  list.push(`file '${String(frames.length - 1).padStart(5, '0')}.jpg'`); await writeFile(join(work, 'list.txt'), list.join('\n'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(work, 'list.txt'), '-vf', 'fps=30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '27', join(out, `${tag}-${label}-intro.mp4`)]);
  const cadence = frames.slice(1).map((f, i) => (f.t - frames[i].t) * 1000);
  result.screencast = { frames: frames.length, seconds: +(frames.at(-1).t - frames[0].t).toFixed(2), medianIntervalMs: pct(cadence, 0.5), p95IntervalMs: pct(cadence, 0.95), note: 'compositor screencast cadence; the app rAF pacing above is the frame-pacing figure' };
}
await writeFile(join(out, `${tag}-${label}-intro.json`), JSON.stringify(result, null, 2));
console.log(JSON.stringify({ pacing, appReport, path: analysis && { start: analysis.startWidthFrac, end: analysis.endWidthFrac, range: analysis.widthFracRange, inside: analysis.stadiumFullyInsideViewportAtAllSamples, minY: analysis.minCameraHeightM, blockers: analysis.blockers, peakSpeedMs: analysis.peakSpeedMs, peakAccelMs2: analysis.peakAccelMs2, length: analysis.pathTotalLengthM }, screencast: result.screencast }, null, 1));
await page.close();
