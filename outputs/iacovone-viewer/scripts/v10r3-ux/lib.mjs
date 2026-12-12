// R3 UX: shared helpers for the camera-motion instrumentation (CDP, real Chrome on the Apple M1 GPU; "mobile" = emulated viewport only).
import { loadavg } from 'node:os';
import { launch, waitLoaded, sleep } from '../v9/cdp.mjs';
export { sleep };

export const BASE = process.env.BASE ?? 'http://127.0.0.1:5199/';
// R2 combined build (the Lead will make these the defaults); `motion` is appended by the caller.
export const R2 = '?glb=r2-all&clad=P&env=v10&lp=low&int=v10&sb=v10&sky=B&night=r2&intro=0';
// REL's release-config makes cam=fast + motion=smooth the DEFAULT: the R2 reference flights are asked for explicitly with motion=off, V9 with cam=off&motion=off.
export const urlFor = (profile, extra = '') => `${BASE}${R2}${profile === 'fast' ? '&cam=fast&motion=off' : profile === 'v9' ? '&cam=off&motion=off' : `&cam=fast&motion=${profile}`}${extra}`;

/** Page-side recorder: one sample per renderer.render() with the rAF timestamp the director used. */
export const RECORDER = String.raw`(() => {
  const A = window.__iacovone; if (window.__R) return true;
  const raf = window.requestAnimationFrame.bind(window); window.__lastRaf = performance.now();
  window.requestAnimationFrame = cb => raf(ts => { window.__lastRaf = ts; cb(ts); });
  const R = window.__R = { on: false, f: [], marks: [] };
  const r = A.renderer, orig = r.render.bind(r);
  r.render = (...x) => { if (!R.on) return orig(...x);
    const t = performance.now(); orig(...x); const c = A.camera, s = A.state(), tg = A.controls.target;
    R.f.push({ ts: window.__lastRaf, t, cpu: performance.now() - t, p: c.position.toArray(), q: c.quaternion.toArray(), tg: tg.toArray(), fov: c.fov, act: s.travelling, prog: A.director.progress, roof: s.roofOpacity, facade: s.facadeOpacity, ctx: s.ctxDim, step: s.step, view: s.view, prog_n: r.info.programs.length, calls: r.info.render.calls, ui: window.__uiProbe ? window.__uiProbe() : null }); };
  R.start = () => { R.f = []; R.marks = []; R.on = true; }; R.stop = () => { R.on = false; return R.f; };
  R.mark = n => R.marks.push({ n, t: performance.now() });
  window.__sleep = ms => new Promise(res => setTimeout(res, ms));
  window.__idle = async (maxMs = 9000) => { const t0 = performance.now(); await window.__sleep(40); while (A.director.active && performance.now() - t0 < maxMs) await window.__sleep(15); await window.__sleep(300); };
  return true; })()`;

export async function open({ profile, mobile = false, extra = '', quality = 'MEDIUM', width, height } = {}) {
  const url = urlFor(profile, extra + (quality ? `&quality=${quality}` : ''));
  const page = await launch({ width: width ?? (mobile ? 390 : 1440), height: height ?? (mobile ? 844 : 900), dpr: mobile ? 2 : 1, mobile });
  await page.send('Page.navigate', { url }); await waitLoaded(page); await sleep(2500);
  const here = await page.evaluate('location.href'); if (here !== url) throw new Error(`foreign page: ${here}`);
  await page.evaluate('window.__iacovone.skipIntro(); 0'); await page.evaluate(RECORDER);
  const gpu = await page.evaluate(`(() => { const g = window.__iacovone.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a'; })()`);
  await page.evaluate(`window.__iacovone.go('explore',{instant:true}); 0`); await sleep(700);
  return { page, gpu, url, header: { date: new Date().toISOString(), loadAvg1min: +loadavg()[0].toFixed(2), url, gpu, viewport: mobile ? '390x844 emulated (DPR2, touch) - NOT a phone' : '1440x900' } };
}

/* ───────── kinematics from samples [{ts,p,q,tg,fov}] ───────── */
const sub = (a, b) => a.map((v, i) => v - b[i]), norm = a => Math.hypot(...a);
const qAngle = (a, b) => { const d = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]); return 2 * Math.acos(Math.min(1, d)); };
export function kinematics(frames) {
  const n = frames.length, out = { t: [], v: [], a: [], j: [], w: [], wa: [], vt: [], dfov: [] };
  for (let i = 1; i < n; i++) { const dt = (frames[i].ts - frames[i - 1].ts) / 1000; if (dt <= 0) continue;
    out.t.push((frames[i].ts + frames[i - 1].ts) / 2 - frames[0].ts);
    out.v.push(norm(sub(frames[i].p, frames[i - 1].p)) / dt);
    out.w.push(qAngle(frames[i].q, frames[i - 1].q) * 180 / Math.PI / dt);
    out.vt.push(norm(sub(frames[i].tg, frames[i - 1].tg)) / dt);
    out.dfov.push((frames[i].fov - frames[i - 1].fov) / dt); }
  const d1 = (arr, ts) => arr.slice(1).map((v, i) => (v - arr[i]) / ((ts[i + 1] - ts[i]) / 1000));
  out.a = d1(out.v, out.t); out.wa = d1(out.w, out.t); out.j = d1(out.a, out.t.slice(1));
  return out;
}
export const stats = (frames, k = kinematics(frames)) => {
  const pk = Math.max(...k.v), wk = Math.max(...k.w), dur = frames.at(-1).ts - frames[0].ts;
  const dts = frames.slice(1).map((f, i) => f.ts - frames[i].ts);
  const maxStep = (arr, ref) => arr.length > 1 ? Math.max(...arr.slice(1).map((v, i) => Math.abs(v - arr[i]))) / (ref || 1) : 0;
  return { durationMs: Math.round(dur), frames: frames.length, peakSpeed: +pk.toFixed(1), meanSpeed: +(k.v.reduce((s, v) => s + v, 0) / k.v.length).toFixed(1), peakOverMean: +(pk / (k.v.reduce((s, v) => s + v, 0) / k.v.length || 1)).toFixed(2),
    startSpeedPct: +(100 * k.v[0] / (pk || 1)).toFixed(1), endSpeedPct: +(100 * k.v.at(-1) / (pk || 1)).toFixed(1),
    maxSpeedStepPct: +(100 * maxStep(k.v, pk)).toFixed(1), accelStepPct: +(100 * maxStep(k.a, Math.max(...k.a.map(Math.abs)))).toFixed(1),
    maxFrameStepM: +Math.max(...frames.slice(1).map((f, i) => norm(sub(f.p, frames[i].p)))).toFixed(2), maxFrameStepDeg: +Math.max(...frames.slice(1).map((f, i) => qAngle(f.q, frames[i].q) * 180 / Math.PI)).toFixed(2), peakAccel: +Math.max(...k.a.map(Math.abs)).toFixed(0), peakJerk: +Math.max(...k.j.map(Math.abs)).toFixed(0),
    peakAngDegS: +wk.toFixed(1), startAngPct: +(100 * k.w[0] / (wk || 1)).toFixed(1), endAngPct: +(100 * k.w.at(-1) / (wk || 1)).toFixed(1), maxAngStepPct: +(100 * maxStep(k.w, wk)).toFixed(1),
    dtP50: +[...dts].sort((x, y) => x - y)[dts.length >> 1].toFixed(1), dtMax: +Math.max(...dts).toFixed(1), dtOver25: dts.filter(d => d > 25).length, dtOver40: dts.filter(d => d > 40).length };
};
