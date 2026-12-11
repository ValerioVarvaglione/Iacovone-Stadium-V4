// V10 experiment: camera flights, V9 (no flag) versus ?cam=fast. Desktop headless Chrome on the real GPU (Apple M1, ANGLE/Metal); mobile = emulated viewport only.
// Usage (dev server on 5199): node --experimental-websocket scripts/v10/measure-camera.mjs <task> <mode> [--mobile] [--out dir]
//   task: flights | shots | interrupt | reduced | cycles | table       mode: v9 | fast   (table merges the two JSON files)
// Every number is OBSERVED in this run. Frame times are requestAnimationFrame intervals during the flight (not GPU times).
import { writeFile, mkdir, readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { loadavg } from 'node:os';
import { fileURLToPath } from 'node:url';
import { launch, waitLoaded, sleep } from '../v9/cdp.mjs';

const args = process.argv.slice(2), [task, mode = 'v9'] = args, flag = n => args.includes(n), opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const here = dirname(fileURLToPath(import.meta.url)), outDir = resolve(opt('--out', resolve(here, '../../../../docs/v10/exp/camera')));
const base = opt('--base', 'http://127.0.0.1:5199/'), mobile = flag('--mobile'), cycles = Number(opt('--cycles', 10));
const url = `${base}?intro=0${mode === 'fast' ? '&cam=fast' : ''}`;
const tag = `${mode}${mobile ? '-mobile' : ''}`;
await mkdir(outDir, { recursive: true });

/* ───────── page-side toolkit ───────── */
const TOOLKIT = `(() => {
  const A = () => window.__iacovone, sleepP = ms => new Promise(r => setTimeout(r, ms));
  const fly = []; if (!A().director.__patched) { const f = A().director.fly; A().director.fly = function (o) { fly.push({ duration: o.duration, t: performance.now() }); return f.call(this, o); }; A().director.__patched = true; }
  const startRec = () => { const rec = { f: [], marks: [], stop: false, mark(n) { rec.marks.push({ n, t: performance.now() }); } };
    const tick = ts => { const a = A(); rec.f.push({ t: ts, p: a.camera.position.toArray(), q: a.camera.quaternion.toArray(), act: a.director.active }); if (!rec.stop) requestAnimationFrame(tick); };
    requestAnimationFrame(tick); return rec; };
  const waitIdle = async (maxMs = 8000) => { const t0 = performance.now(); await sleepP(30); while (A().director.active && performance.now() - t0 < maxMs) await sleepP(20); await sleepP(220); };
  const canvas = () => document.querySelector('#viewport canvas') || document.querySelector('canvas');
  const fire = (type, init = {}) => canvas().dispatchEvent(type === 'wheel' ? new WheelEvent('wheel', { deltaY: 120, bubbles: true, ...init }) : new PointerEvent(type, { bubbles: true, clientX: 700, clientY: 400, pointerId: 1, pointerType: 'mouse', isPrimary: true, ...init }));
  window.__m = { A, sleepP, fly, startRec, waitIdle, fire, canvas };
  return true; })()`;

const FLIGHTS = (sector, other) => [
  ['Esterno → Settore (panoramica)', `a.go('sector')`],
  ['Settore → Anello', `a.go('sector',{sector:'${sector}'})`],
  ['Anello → Area', `a.go('seats',{sector:'${sector}'})`],
  ['Area → Anteprima dal posto', `a.go('seats',{sector:'${sector}',view:'preview'})`],
  ['Posto → posto adiacente', `a.switchPreviewSeat(a.seats().neighbour(a.seats().byId.get(a.state().seat),1))`],
  ['Anteprima → Area (ritorno)', `a.go('seats',{sector:'${sector}',view:'map'})`],
  ['Area → Anello (indietro)', `a.go('sector',{sector:'${sector}'})`],
  ['Anello → Settore (indietro)', `a.go('sector')`],
  ['Settore → Esterno', `a.go('explore')`],
  ['Esterno → Anello (diretto)', `a.go('sector',{sector:'${other}'})`],
  ['Anello → Anteprima (diretto)', `a.go('seats',{sector:'${other}',view:'preview'})`],
  ['Anteprima → Esterno', `a.go('explore')`],
];

const flightExpr = (js, maxMs = 8000) => `(async () => { const M = window.__m, a = M.A(); M.fly.length = 0;
  const p0 = a.camera.position.toArray(), q0 = a.camera.quaternion.toArray(), t0 = performance.now(), e0 = Date.now(), rec = M.startRec();
  ${js};
  await M.sleepP(20); let guard = performance.now();
  while (performance.now() - guard < ${maxMs}) { const last = rec.f.at(-1); if (rec.f.length > 3 && last && !last.act && last.t > t0 + 30) break; await M.sleepP(15); }
  const endState = a.state(); rec.stop = true; await M.sleepP(60);
  return { href: location.href, p0, q0, t0, e0, f: rec.f, planned: M.fly.map(x => x.duration * 1000), endState }; })()`;

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const angle = (a, b) => { const d = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]); return 2 * Math.acos(Math.min(1, d)) * 180 / Math.PI; };
const pct = (arr, p) => { if (!arr.length) return null; const s = [...arr].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)]; };
const mean = arr => (arr.length ? arr.reduce((x, y) => x + y, 0) / arr.length : null);
const r1 = x => (x == null ? null : +x.toFixed(1));
function metrics(res) {
  const frames = res.f.filter(x => x.t >= res.t0 - 5), moving = [], end = frames.findIndex((x, i) => i > 0 && !x.act);
  const used = end < 0 ? frames : frames.slice(0, end + 1);
  let path = 0, rot = 0, prevP = res.p0, prevQ = res.q0; const dts = [];
  used.forEach((x, i) => { path += dist(prevP, x.p); rot += angle(prevQ, x.q); prevP = x.p; prevQ = x.q; if (i > 0) dts.push(x.t - used[i - 1].t); });
  void moving;
  const measured = used.length ? used.at(-1).t - res.t0 : 0;
  return { plannedMs: res.planned[0] != null ? Math.round(res.planned[0]) : null, measuredMs: Math.round(measured), frames: used.length, frameMeanMs: r1(mean(dts)), frameP95Ms: r1(pct(dts, 0.95)), frameMaxMs: r1(Math.max(0, ...dts)),
    pathM: r1(path), chordM: r1(dist(res.p0, used.at(-1)?.p ?? res.p0)), rotTotalDeg: r1(rot), rotNetDeg: r1(angle(res.q0, used.at(-1)?.q ?? res.q0)), endStep: res.endState.step, endView: res.endState.view, endSeat: res.endState.seat, stillTravelling: res.endState.travelling };
}

async function open({ reducedMotion = false } = {}) {
  const page = await launch({ width: mobile ? 390 : 1440, height: mobile ? 844 : 900, dpr: mobile ? 2 : 1, mobile });
  if (reducedMotion) await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await page.send('Page.navigate', { url }); await waitLoaded(page); await sleep(2500);
  const here = await page.evaluate('location.href'); if (here !== url) throw new Error(`attached to a foreign page: ${here}`);   // shared-Chrome guard (random CDP port per launch, see scripts/v9/cdp.mjs)
  await page.evaluate('window.__iacovone.skipIntro(); 0'); await page.evaluate(TOOLKIT);
  const gpu = await page.evaluate(`(() => { const c = document.createElement('canvas'), g = c.getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e.UNMASKED_RENDERER_WEBGL); })()`);
  await page.evaluate(`window.__iacovone.go('explore',{instant:true}); 0`); await sleep(600);
  return { page, gpu };
}
const header = (gpu, extra = {}) => ({ date: new Date().toISOString(), loadAvg1min: +loadavg()[0].toFixed(2), concurrentChromeProcesses: 'other agents may run headless Chrome at the same time (see CAMERA.md)', mode, url, viewport: mobile ? '390x844 emulated (DPR2, touch) - NOT a phone measurement' : '1440x900', gpu, ...extra });
const save = async (name, obj) => { const f = resolve(outDir, `${name}-${tag}.json`); await writeFile(f, JSON.stringify(obj, null, 2)); console.log('written', f); };

/* ───────── tasks ───────── */
if (task === 'flights') {
  const { page, gpu } = await open(), reps = [['west', 'north'], ['east', 'south'], ['north', 'west']], rows = new Map();
  for (const [sector, other] of reps) {
    await page.evaluate(`window.__iacovone.go('explore',{instant:true}); 0`); await sleep(500);
    for (const [label, js] of FLIGHTS(sector, other)) {
      const res = await page.evaluate(flightExpr(js)); await sleep(250);
      if (!res || res.error) { console.log('ERR', label, res?.error ?? 'no result (evaluate returned undefined)', await page.evaluate('location.href + " api=" + typeof window.__iacovone + " m=" + typeof window.__m'), JSON.stringify(page.events.filter(e => /crash|Navigat|navigat/.test(e.method)).slice(-3).map(e => e.method))); continue; }
      if (res.href !== url) throw new Error(`page navigated away during the run (foreign navigation?): ${res.href}`);
      const m = metrics(res); console.log(label.padEnd(34), JSON.stringify(m));
      const e = rows.get(label) ?? { label, runs: [], dts: [] }; e.runs.push(m); rows.set(label, e);
      const frames = res.f.filter(x => x.t >= res.t0 - 5), end = frames.findIndex((x, i) => i > 0 && !x.act);
      const used = end < 0 ? frames : frames.slice(0, end + 1); used.forEach((x, i) => { if (i > 0) e.dts.push(x.t - used[i - 1].t); });
    }
  }
  const summary = [...rows.values()].map(e => ({ label: e.label, n: e.runs.length, plannedMs: e.runs.map(r => r.plannedMs), measuredMs: e.runs.map(r => r.measuredMs), frames: e.runs.map(r => r.frames),
    frameMeanMs: r1(mean(e.dts)), frameP95Ms: r1(pct(e.dts, 0.95)), frameMaxMs: r1(Math.max(...e.dts)), pathM: e.runs.map(r => r.pathM), chordM: e.runs.map(r => r.chordM), rotTotalDeg: e.runs.map(r => r.rotTotalDeg), rotNetDeg: e.runs.map(r => r.rotNetDeg), endStates: [...new Set(e.runs.map(r => `${r.endStep}/${r.endView}`))], stillTravelling: e.runs.some(r => r.stillTravelling) }));
  const checks = await page.evaluate(`(async () => { const a = window.__iacovone, out = []; a.go('explore',{instant:true}); await new Promise(r => setTimeout(r, 400));
    for (const [n, o] of [['sector', {}], ['sector', { sector: 'west' }], ['sector', { sector: 'north' }], ['seats', { sector: 'east' }], ['seats', { sector: 'south', view: 'preview' }]]) { a.go(n, { ...o, instant: true }); await new Promise(r => setTimeout(r, 250)); } return 'ok'; })()`);
  void checks;
  await save('flights', header(gpu, { reps, summary })); await page.close();
}

if (task === 'paths') {   // collision probe of the planned paths (src checkPath: 160 samples against stands/concourse geometry), from each start key
  const { page, gpu } = await open(), out = [];
  const seq = [['explore', `a.go('explore',{instant:true})`, [['sector', {}], ['sector', { sector: 'west' }], ['sector', { sector: 'north' }], ['seats', { sector: 'east', view: 'preview' }]]],
    ['overview', `a.go('sector',{instant:true})`, [['sector', { sector: 'south' }], ['explore', {}]]],
    ['focus', `a.go('sector',{sector:'west',instant:true})`, [['seats', { sector: 'west' }], ['seats', { sector: 'west', view: 'preview' }], ['explore', {}], ['sector', {}]]],
    ['eye', `a.go('seats',{sector:'north',view:'preview',instant:true})`, [['explore', {}], ['seats', { sector: 'north', view: 'map' }], ['sector', { sector: 'north' }], ['sector', {}]]]];
  for (const [from, setup, targets] of seq) {
    for (const [n, o] of targets) {
      await page.evaluate(`(async () => { const a = window.__iacovone; ${setup}; await new Promise(r => setTimeout(r, 500)); })()`);
      const r = await page.evaluate(`(() => { const a = window.__iacovone; return a.checkPath(${JSON.stringify(n)}, ${JSON.stringify(o)}); })()`);
      out.push({ from, request: `${n} ${JSON.stringify(o)}`, ...r });
    }
  }
  out.forEach(r => console.log(JSON.stringify(r)));
  await save('paths', header(gpu, { paths: out })); await page.close();
}

if (task === 'shots') {   // real-time screencast frames of selected flights (JPEG, canvas of our own model); frames chosen by wall-clock fraction of the measured flight
  const { page, gpu } = await open(); const shotDir = resolve(outDir, `shots-${tag}`); await mkdir(shotDir, { recursive: true });
  const jobs = [['01-esterno-settore', `a.go('sector')`], ['02-settore-anello', `a.go('sector',{sector:'west'})`], ['03-anello-area', `a.go('seats',{sector:'west'})`], ['04-area-anteprima', `a.go('seats',{sector:'west',view:'preview'})`],
    ['05-posto-posto', `a.switchPreviewSeat(a.seats().neighbour(a.seats().byId.get(a.state().seat),1))`], ['06-anteprima-area', `a.go('seats',{sector:'west',view:'map'})`], ['07-area-esterno', `a.go('explore')`]];
  const index = [];
  for (const [name, js] of jobs) {
    await page.send('Page.startScreencast', { format: 'jpeg', quality: 62, everyNthFrame: 1 });
    const t = Date.now(), frames = []; let stop = false;
    const pump = (async () => { while (!stop) { while (page.events.length) { const m = page.events.shift(); if (m.method === 'Page.screencastFrame') { frames.push({ ts: m.params.metadata.timestamp * 1000, data: m.params.data }); page.send('Page.screencastFrameAck', { sessionId: m.params.sessionId }); } } await sleep(8); } })();
    const res = await page.evaluate(flightExpr(js)); await sleep(200); stop = true; await pump; await page.send('Page.stopScreencast');
    const m = metrics(res), start = res.e0, dur = Math.max(m.measuredMs, 1), inFlight = frames.filter(f => f.ts >= start - 20 && f.ts <= start + dur + 40);
    const pick = [0.12, 0.35, 0.55, 0.78, 0.95].map(fr => { const want = start + fr * dur; return inFlight.reduce((best, f) => (best && Math.abs(best.ts - want) <= Math.abs(f.ts - want) ? best : f), null); }).filter(Boolean);
    const uniq = [...new Set(pick)]; let i = 0; const saved = [];
    for (const f of uniq) { const file = `threejs__camera-${tag}__${name}__f${++i}.jpg`; await writeFile(resolve(shotDir, file), Buffer.from(f.data, 'base64')); saved.push({ file, atMs: Math.round(f.ts - start) }); }
    console.log(name, 'screencast frames in flight:', inFlight.length, 'saved', saved.length, 'measured', m.measuredMs); index.push({ name, measuredMs: m.measuredMs, plannedMs: m.plannedMs, screencastFramesInFlight: inFlight.length, saved }); void t;
    await sleep(300);
  }
  await save('shots', header(gpu, { index })); await page.close();
}

if (task === 'interrupt') {
  const { page, gpu } = await open(), results = [];
  const jump = (f, tMark) => {   // largest per-frame displacement / rotation in the 4 frames after the mark versus the largest in the whole preceding flight
    const i = f.findIndex(x => x.t >= tMark), before = [], after = [];
    f.forEach((x, k) => { if (k === 0) return; const m = { d: dist(f[k - 1].p, x.p), r: angle(f[k - 1].q, x.q) }; if (k < i) before.push(m); else if (k <= i + 3) after.push(m); });
    const around = [], k0 = Math.max(1, i - 2); for (let k = k0; k <= Math.min(f.length - 1, i + 8); k++) around.push([r1(dist(f[k - 1].p, f[k].p)), r1(angle(f[k - 1].q, f[k].q)), r1(f[k].t - f[k - 1].t)]);
    const steps = []; for (let k = Math.max(2, i); k <= Math.min(f.length - 1, i + 3); k++) steps.push(Math.abs(dist(f[k - 1].p, f[k].p) - dist(f[k - 2].p, f[k - 1].p)));
    return { around, maxSpeedStepM: r1(Math.max(0, ...steps)), maxBeforeM: r1(Math.max(0, ...before.map(x => x.d))), maxAfterM: r1(Math.max(0, ...after.map(x => x.d))), maxBeforeDeg: r1(Math.max(0, ...before.map(x => x.r))), maxAfterDeg: r1(Math.max(0, ...after.map(x => x.r))) };
  };
  const scenario = async (name, body, finalGo) => {   // body runs in page, returns { f, marks, extra }; finalGo = js that recreates the expected final pose instantly
    await page.evaluate(`window.__iacovone.go('explore',{instant:true}); 0`); await sleep(500);
    const errBefore = page.events.filter(e => e.method === 'Runtime.exceptionThrown').length;
    const res = await page.evaluate(`(async () => { const M = window.__m, a = M.A(); M.fly.length = 0; const rec = M.startRec(); const extra = {}; ${body}; await M.waitIdle(); rec.stop = true; await M.sleepP(60);
      return { f: rec.f, marks: rec.marks, extra, state: a.state(), cam: a.camera.position.toArray(), enabled: a.controls.enabled, active: a.director.active }; })()`);
    if (res?.error) { console.log('ERR', name, res.error); results.push({ name, error: res.error }); return; }
    const expected = finalGo ? await page.evaluate(`(async () => { const a = window.__iacovone; ${finalGo}; await new Promise(r => setTimeout(r, 400)); return a.camera.position.toArray(); })()`) : null;
    const errs = page.events.filter(e => e.method === 'Runtime.exceptionThrown').length - errBefore;
    const mk = res.marks.at(-1) ? jump(res.f, res.marks.at(-1).t) : null;
    const out = { name, mode, endStep: res.state.step, endSector: res.state.sectorFocus, endView: res.state.view, endSeat: res.state.seat, travelling: res.active, controlsEnabled: res.enabled, finalPoseErrorM: expected ? r1(dist(res.cam, expected)) : null, jumpAtLastEvent: mk, extra: res.extra, exceptions: errs };
    console.log(JSON.stringify(out)); results.push(out);
  };
  // 1: tap on the 3D view at 40 % of the planned flight (Esterno → Anello). cam=fast: the flight stops where it is. V9: input is ignored, the flight completes.
  await scenario('tap sul 3D a metà di Esterno→Anello', `a.go('sector',{sector:'west'}); await M.sleepP(0.4*M.fly.at(-1).duration*1000); const c = a.camera.position.toArray(); rec.mark('tap'); M.fire('pointerdown'); M.fire('touchstart'); await M.sleepP(16);
    extra.cameraAtTapM = +Math.hypot(...a.camera.position.toArray().map((v,i)=>v-c[i])).toFixed(2); M.fire('pointerup'); await M.sleepP(500);
    extra.stoppedWithin500ms = !a.director.active; extra.brakeDistanceM = +Math.hypot(...a.camera.position.toArray().map((v,i)=>v-c[i])).toFixed(2); extra.stepAfterTap = a.state().step; extra.pickedSectorByTap = a.state().step === 'seats'`, `a.go('sector',{sector:'west',instant:true})`);
  // 2: wheel during flight, then a new go() from the stopped pose
  await scenario('rotellina a metà di Esterno→Anello, poi Anello→Area', `a.go('sector',{sector:'west'}); await M.sleepP(0.4*M.fly.at(-1).duration*1000); rec.mark('wheel'); M.fire('wheel'); await M.sleepP(300); extra.activeAfterWheel = a.director.active; a.go('seats',{sector:'west'})`, `a.go('seats',{sector:'west',instant:true})`);
  // 3: redirect with a UI call: Esterno → Anello, at 40 % back to Esterno
  await scenario('reindirizzo: Esterno→Anello, a metà torna a Esterno', `a.go('sector',{sector:'west'}); await M.sleepP(0.4*M.fly.at(-1).duration*1000); rec.mark('go'); a.go('explore')`, `a.go('explore',{instant:true})`);
  // 4: four redirects 110 ms apart, ending on the seat preview
  await scenario('quattro reindirizzi ravvicinati (110 ms) → Anteprima', `a.go('sector',{sector:'west'}); await M.sleepP(110); a.go('seats',{sector:'west'}); await M.sleepP(110); a.go('sector',{sector:'north'}); await M.sleepP(110); a.go('explore'); await M.sleepP(110); rec.mark('last'); a.go('seats',{sector:'east',view:'preview'})`, `a.go('seats',{sector:'east',view:'preview',instant:true})`);
  // 5: Escape key (UI handler) during Area → Anteprima
  await scenario('Esc a metà di Area→Anteprima', `a.go('seats',{sector:'west'}); await M.waitIdle(); a.go('seats',{sector:'west',view:'preview'}); await M.sleepP(0.4*M.fly.at(-1).duration*1000); rec.mark('esc'); document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))`, `a.go('seats',{sector:'west',view:'map',instant:true})`);
  // 6: tap on the 3D view at 40 % of Area → Anteprima (eye): limits must not snap the pose
  await scenario('tap sul 3D a metà di Area→Anteprima', `a.go('seats',{sector:'west'}); await M.waitIdle(); a.go('seats',{sector:'west',view:'preview'}); await M.sleepP(0.4*M.fly.at(-1).duration*1000); const c = a.camera.position.toArray(); rec.mark('tap'); M.fire('pointerdown'); await M.sleepP(16);
    await M.sleepP(500); extra.stoppedWithin500ms = !a.director.active; extra.brakeDistanceM = +Math.hypot(...a.camera.position.toArray().map((v,i)=>v-c[i])).toFixed(2); extra.camKey = a.camKey()`, null);
  // 7: seat → seat glide interrupted by a second seat change and by a tap
  await scenario('posto→posto: due cambi ravvicinati + tap', `a.go('seats',{sector:'west',view:'preview'}); await M.waitIdle(); const s0 = a.seats().byId.get(a.state().seat); const n1 = a.seats().neighbour(s0,1), n2 = a.seats().neighbour(s0,2);
    a.switchPreviewSeat(n1); await M.sleepP(120); rec.mark('second'); a.switchPreviewSeat(n2); await M.sleepP(80); M.fire('pointerdown'); await M.sleepP(400); extra.expectedSeat = n2.id; extra.activeAfter = a.director.active`, null);
  await save('interrupt', header(gpu, { results })); await page.close();
}

if (task === 'reduced') {
  const { page, gpu } = await open({ reducedMotion: true });
  const out = await page.evaluate(`(async () => { const M = window.__m, a = M.A(), r = [], probe = async (label, js) => { M.fly.length = 0; js(); await M.sleepP(40); const s = a.state(); r.push({ label, travellingAfter40ms: a.director.active, flightsStarted: M.fly.length, step: s.step, view: s.view, seat: s.seat, cam: s.camera }); await M.sleepP(300); };
    await probe('Esterno → Settore', () => a.go('sector')); await probe('Settore → Anello', () => a.go('sector', { sector: 'west' })); await probe('Anello → Area', () => a.go('seats', { sector: 'west' })); await probe('Area → Anteprima', () => a.go('seats', { sector: 'west', view: 'preview' }));
    await probe('Posto → posto', () => a.switchPreviewSeat(a.seats().neighbour(a.seats().byId.get(a.state().seat), 1))); await probe('Anteprima → Esterno', () => a.go('explore'));
    return { reducedMatches: matchMedia('(prefers-reduced-motion: reduce)').matches, r }; })()`);
  console.log(JSON.stringify(out, null, 1)); await save('reduced', header(gpu, out)); await page.close();
}

if (task === 'cycles') {
  const { page, gpu } = await open(), sectors = ['west', 'east', 'north', 'south'], rows = [];
  const read = async () => { await page.send('HeapProfiler.collectGarbage'); await sleep(250); return page.evaluate(`(() => { const a = window.__iacovone, i = a.renderer.info; return { geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs?.length ?? null, heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(2), step: a.state().step, camera: a.state().camera }; })()`); };
  const cycle = sector => `(async () => { const M = window.__m, a = M.A(), t0 = performance.now(); const steps = [['sector'], ['sector',{sector:'${sector}'}], ['seats',{sector:'${sector}'}], ['seats',{sector:'${sector}',bookingView:'seats'}], ['seats',{sector:'${sector}',view:'preview'}], ['explore']];
    for (const s of steps) { a.go(s[0], s[1] ?? {}); await M.waitIdle(); } return Math.round(performance.now() - t0); })()`;
  await page.evaluate(`window.__iacovone.go('explore',{instant:true}); 0`); await sleep(500); const start = await read();
  for (let c = 0; c < cycles; c++) { const sector = sectors[c % 4], ms = await page.evaluate(cycle(sector)); rows.push({ cycle: c + 1, sector, wallMs: ms, ...(await read()) }); console.log(JSON.stringify(rows.at(-1))); }
  const ref = rows[Math.min(3, rows.length - 1)], last = rows.at(-1);
  const summary = { geometriesDelta: last.geometries - ref.geometries, texturesDelta: last.textures - ref.textures, programsDelta: last.programs - ref.programs, heapDeltaMB: +(last.heapMB - ref.heapMB).toFixed(2), heapStartMB: start.heapMB, heapEndMB: last.heapMB, referenceCycle: ref.cycle, endsAtExplore: last.step === 'explore' };
  console.log('SUMMARY', JSON.stringify(summary)); await save('cycles', header(gpu, { cycles, start, rows, summary })); await page.close();
}

if (task === 'table') {
  const get = async m => JSON.parse(await readFile(resolve(outDir, `flights-${m}${mobile ? '-mobile' : ''}.json`), 'utf8'));
  const [v9, fast] = [await get('v9'), await get('fast')], fmt = a => (Array.isArray(a) ? `${Math.round(mean(a))}` : a), med = a => fmt(a);
  const lines = ['| Transizione | pian. V9 (ms) | mis. V9 | pian. fast | mis. fast | frame V9 | frame fast | frame mean/P95 V9 (ms) | mean/P95 fast | percorso V9 → fast (m) | rotazione totale V9 → fast (°) | rotazione netta V9 → fast (°) |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
  for (const a of v9.summary) { const b = fast.summary.find(x => x.label === a.label); if (!b) continue;
    lines.push(`| ${a.label} | ${med(a.plannedMs)} | ${med(a.measuredMs)} | ${med(b.plannedMs)} | ${med(b.measuredMs)} | ${med(a.frames)} | ${med(b.frames)} | ${a.frameMeanMs} / ${a.frameP95Ms} | ${b.frameMeanMs} / ${b.frameP95Ms} | ${med(a.pathM)} → ${med(b.pathM)} | ${med(a.rotTotalDeg)} → ${med(b.rotTotalDeg)} | ${med(a.rotNetDeg)} → ${med(b.rotNetDeg)} |`); }
  console.log(lines.join('\n')); await writeFile(resolve(outDir, `table${mobile ? '-mobile' : ''}.md`), lines.join('\n') + '\n');
}
