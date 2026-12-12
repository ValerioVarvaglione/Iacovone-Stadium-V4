// R2 / PERF: night-mode diagnosis from the performance side. MEASUREMENT ONLY (no src/ change).
// Usage: node --experimental-websocket scripts/v10r2/night-diag.mjs <url> <label> [--out dir] [--cpu N] [--reps N] [--no-captures]
//   <url>   e.g. https://valeriovarvaglione.github.io/Iacovone-Stadium-V4/?nc=1  or  http://127.0.0.1:5199/?glb=exp-all&clad=P&env=v10&lp=low&int=v10&cam=fast
//   --cpu N Emulation.setCPUThrottlingRate (EMULATED slower CPU; the GPU is still the desktop M1)
// Real Apple M1 GPU through ANGLE/Metal in headless Chrome (the GPU string is recorded). One Chrome at a time; closed at the end.
// Tests (all on the same page object; "cold" = fresh page load, no night frame drawn yet):
//   A  cold first night frame / first back-to-day frame, render + readPixels (GPU-inclusive), programs diff, PMREM bakes during the switch
//   B  real-time transition through the app's own render loop (setTodTarget): render-call intervals, CPU time in render(), programs, shadow-map renders, env/dome swaps
//   C  deterministic tod sweep (render+readPixels per step): mean luminance, 8 horizontal bands, pixel-level mean abs diff, row gradient, ms/frame, per view
//   D  ablation of the worst luminance jumps: re-render the later tod with ONE state group held at its earlier value; the group whose hold removes the jump is the cause
//   E  20 cycles day<->night: renderer.info programs/geometries/textures growth
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { launch, sleep } from '../v9/cdp.mjs';

const args = process.argv.slice(2), [url0, label = 'run'] = args, opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
if (!url0) throw new Error('usage: night-diag.mjs <url> <label>');
const here = dirname(fileURLToPath(import.meta.url)), outDir = resolve(opt('--out', resolve(here, '../../../../docs/v10/r2/perf')));
const cpu = Number(opt('--cpu', 1)), REPS = Number(opt('--reps', 2)), captures = !args.includes('--no-captures');
const url = /[?&]intro=/.test(url0) ? url0 : url0 + (url0.includes('?') ? '&' : '?') + 'intro=0';
await mkdir(join(outDir, 'captures'), { recursive: true });
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
const pct = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)]; };
const r2 = x => (x == null || Number.isNaN(x) ? null : +x.toFixed(2));

import { TOOLKIT, VIEWS } from './toolkit.mjs';

const page = await launch({ width: 1440, height: 900, dpr: 1 });
const out = { schema: 'iacovone-night-diag/1', label, url, date: new Date().toISOString(), machine: 'Apple M1 8 GB, Chrome headless new, desktop 1440x900 DPR1 (NOT a phone)', cpuThrottleEmulated: cpu };
const loadPage = async () => {
  await page.send('Page.navigate', { url: 'about:blank' }); await sleep(250);
  await page.send('Network.enable'); await page.send('Network.setCacheDisabled', { cacheDisabled: true });
  if (cpu > 1) await page.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  await page.send('Page.navigate', { url });
  const t0 = Date.now(); while (Date.now() - t0 < 120000) { if (await page.evaluate('window.__iacovone?.state?.().loaded === true')) break; await sleep(200); }
  await page.evaluate('window.__iacovone.skipIntro(); window.__iacovone.seek("explore"); window.__iacovone.snap?.(); 0'); await sleep(2500);
  await page.evaluate(TOOLKIT);
};
const shot = async name => { if (captures) await page.shot(join(outDir, 'captures', name), 82); };
try {
  await loadPage();
  out.href = await page.evaluate('location.href'); out.ua = await page.evaluate('navigator.userAgent');
  out.gpu = await page.evaluate(`(() => { const gl = window.__iacovone.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a'; })()`);
  out.viewport = await page.evaluate('({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio, canvas: [__iacovone.renderer.domElement.width, __iacovone.renderer.domElement.height], pixelRatio: __iacovone.renderer.getPixelRatio() })');
  out.profile = await page.evaluate('(() => { const d = window.__iacovone.diagnostics(); return { profile: d.profile, dpr: d.dpr }; })()');
  out.lightPreset = await page.evaluate('window.__lightV10?.preset ?? null');
  out.envSwap = await page.evaluate('window.__iacovone.envSwap');
  out.shadow = await page.evaluate('(() => { const r = window.__iacovone.renderer; const l = []; window.__iacovone.scene.traverse(o => { if (o.isDirectionalLight) l.push({ castShadow: o.castShadow, intensity: o.intensity, map: o.shadow?.map ? [o.shadow.map.width, o.shadow.map.height] : o.shadow?.mapSize?.toArray() }); }); return { enabled: r.shadowMap.enabled, autoUpdate: r.shadowMap.autoUpdate, type: r.shadowMap.type, dirLights: l }; })()');
  console.log(label, out.gpu, out.href, JSON.stringify(out.profile));

  /* ───── A: cold first night frame, render + readPixels ───── */
  out.coldDirect = [];
  for (let rep = 0; rep < REPS + 1; rep++) {
    if (rep > 0) await loadPage();
    await page.evaluate('window.__nd.hook(); 0');
    const r = await page.evaluate(`(() => { const T = window.__nd, a = window.__iacovone; T.pmremCalls = 0; const before = T.programs(), c0 = T.counts();
      const dayFrames = [T.frame().ms, T.frame().ms, T.frame().ms];
      a.setTod(1); const first = T.frame().ms; const after1 = T.programs(), c1 = T.counts(); const steady = [T.frame().ms, T.frame().ms, T.frame().ms, T.frame().ms];
      a.setTod(0); const backFirst = T.frame().ms; const c2 = T.counts(); const backSteady = [T.frame().ms, T.frame().ms, T.frame().ms];
      return { dayFramesMs: dayFrames, firstNightFrameMs: first, nightSteadyMs: steady, firstBackToDayMs: backFirst, backSteadyMs: backSteady, programsBefore: c0.programs, programsAfterNight: c1.programs, programsAfterBack: c2.programs, newProgramsAtNight: after1.filter(x => !before.includes(x)), pmremBakes: T.pmremCalls, counts: [c0, c1, c2] }; })()`);
    out.coldDirect.push(r); console.log('A cold', rep, 'first night', r.firstNightFrameMs.toFixed(1), 'steady', r.nightSteadyMs.map(x => x.toFixed(1)).join('/'), 'new programs', r.newProgramsAtNight.length, 'pmrem', r.pmremBakes);
  }

  /* ───── B: real-time transition through the app's render loop ───── */
  out.realtime = [];
  const runRT = async (cold, dirLabel, target) => {
    await page.evaluate(`(() => { const T = window.__nd; T.hook(); T.log = []; T.shadowRenders = 0; T.pmremCalls = 0; T.rec = true; window.__iacovone.setTodTarget(${target}); })(); 0`);
    const t0 = Date.now(); while (Date.now() - t0 < 6000) { const s = await page.evaluate('Math.abs(window.__iacovone.state().tod - ' + target + ')'); if (s < 1e-6) break; await sleep(100); }
    await sleep(600);       // idle tail: the loop must stop (render on demand)
    const res = await page.evaluate(`(() => { const T = window.__nd; T.rec = false; const L = T.log, n = L.length; return { L, shadowRenders: T.shadowRenders, pmremBakes: T.pmremCalls, counts: T.counts() }; })()`);
    const L = res.L, dts = []; for (let i = 1; i < L.length; i++) dts.push(L[i].t - L[i - 1].t);
    const active = L.filter(x => x.tod > 0 && x.tod < 1), moving = []; for (let i = 1; i < L.length; i++) if (L[i].tod !== L[i - 1].tod || (L[i].tod > 0 && L[i].tod < 1)) moving.push(dts[i - 1]);
    const frames = moving.filter(d => d < 500), dropped = frames.reduce((t, d) => t + Math.max(0, Math.round(d / 16.67) - 1), 0);
    const envSwaps = L.reduce((t, x, i) => t + (i && x.envUuid !== L[i - 1].envUuid ? 1 : 0), 0), domeSwaps = L.reduce((t, x, i) => t + (i && x.domeUuid !== L[i - 1].domeUuid ? 1 : 0), 0);
    const envSwapAt = L.map((x, i) => (i && x.envUuid !== L[i - 1].envUuid ? { tod: +x.tod.toFixed(3), envI: [r2(L[i - 1].envI), r2(x.envI)] } : null)).filter(Boolean);
    const domeSwapAt = L.map((x, i) => (i && x.domeUuid !== L[i - 1].domeUuid ? +x.tod.toFixed(3) : null)).filter(v => v !== null);
    const castChanges = L.filter((x, i) => i && x.castShadow !== L[i - 1].castShadow).map(x => ({ tod: +x.tod.toFixed(3), castShadow: x.castShadow }));
    const progMax = Math.max(...L.map(x => x.programs)), progMin = Math.min(...L.map(x => x.programs)), geoMinMax = [Math.min(...L.map(x => x.geos)), Math.max(...L.map(x => x.geos))], pxMinMax = [Math.min(...L.map(x => x.px)), Math.max(...L.map(x => x.px))];
    const worst = L.map((x, i) => ({ i, tod: x.tod, cpuMs: x.ms, dt: i ? dts[i - 1] : 0, programs: x.programs })).sort((a, b) => b.cpuMs - a.cpuMs).slice(0, 3);
    const rec = { transition: dirLabel, cold, frames: frames.length, durationMs: r2(frames.reduce((t, d) => t + d, 0)), dtP50: r2(med(frames)), dtP95: r2(pct(frames, 0.95)), dtP99: r2(pct(frames, 0.99)), dtMax: r2(Math.max(0, ...frames)), hitchOver25: frames.filter(d => d > 25).length, hitchOver33: frames.filter(d => d > 33.4).length, hitchOver50: frames.filter(d => d > 50).length, droppedFramesEstimate: dropped,
      cpuRenderP50: r2(med(L.map(x => x.ms))), cpuRenderP95: r2(pct(L.map(x => x.ms), 0.95)), cpuRenderMax: r2(Math.max(...L.map(x => x.ms))), worstCpuFrames: worst.map(w => ({ ...w, cpuMs: r2(w.cpuMs), dt: r2(w.dt), tod: +w.tod.toFixed(3) })),
      programsMinMax: [progMin, progMax], geometriesMinMax: geoMinMax, pixelRatioMinMax: pxMinMax, longestDtMs: r2(Math.max(0, ...dts)), newProgramsDuringTransition: progMax - progMin, shadowMapRenders: res.shadowRenders, pmremBakes: res.pmremBakes, envSwaps, envSwapAt, domeSwaps, domeSwapAt, castShadowChanges: castChanges, counts: res.counts, rendersTotal: L.length };
    return rec;
  };
  // cold: fresh page, first ever day->night
  for (let rep = 0; rep < REPS; rep++) {
    if (rep > 0) await loadPage();
    for (const [cold, lab, tgt] of [[true, 'giorno->notte', 1], [true, 'notte->giorno', 0], [false, 'giorno->notte', 1], [false, 'notte->giorno', 0]]) {
      const r = await runRT(cold, lab, tgt); r.rep = rep; out.realtime.push(r);
      console.log('B', rep, lab, cold ? 'COLD(first)' : 'warm', 'frames', r.frames, 'dt p50/p95/max', r.dtP50, r.dtP95, r.dtMax, 'hitch>33', r.hitchOver33, 'dropped', r.droppedFramesEstimate, 'cpuMax', r.cpuRenderMax, 'newProg', r.newProgramsDuringTransition, 'shadowRenders', r.shadowMapRenders, 'envSwaps', r.envSwaps, JSON.stringify(r.envSwapAt), 'domeSwapAt', JSON.stringify(r.domeSwapAt));
    }
  }
  /* idle check: after a transition the loop stops */
  out.idleAfterTransition = await page.evaluate(`new Promise(res => { const T = window.__nd; T.log = []; T.rec = true; setTimeout(() => { T.rec = false; res({ rendersIn1s: T.log.length }); }, 1000); })`);

  /* ───── C: deterministic sweep ───── */
  out.sweep = {};
  const steps = []; for (let t = 0; t <= 1.0001; t += 0.01) steps.push(+t.toFixed(3)); for (let t = 0.46; t <= 0.5401; t += 0.002) steps.push(+t.toFixed(3)); for (let t = 0.0; t <= 0.1201; t += 0.005) steps.push(+t.toFixed(3));
  const sorted = [...new Set(steps)].sort((a, b) => a - b);
  for (const [name, js] of Object.entries(VIEWS)) {
    await page.evaluate(js + '; window.__iacovone.setTod(0); 0'); await sleep(1200); await page.evaluate('window.__iacovone.seek(window.__iacovone.state().step === "explore" ? "explore" : window.__iacovone.state().step, { sector: "west", view: window.__iacovone.state().view }); 0').catch(() => {});
    if (name === 'horizon') await page.evaluate(js + '; 0');
    await sleep(600);
    const rows = await page.evaluate(`(() => { const T = window.__nd, a = window.__iacovone, rows = []; T.resetDiff(); a.setTod(0); T.frame(); T.frame(); T.resetDiff(); for (const t of ${JSON.stringify(sorted)}) { a.setTod(t); const f = T.frame(); rows.push({ t, ...f }); } a.setTod(0); return rows; })()`);
    // consecutive-step analysis on the uniform 0.01 grid and on the fine grids separately
    const analyse = (grid, filter) => { const rs = rows.filter(r => filter(r.t)); const st = []; for (let i = 1; i < rs.length; i++) { const dt = rs[i].t - rs[i - 1].t; st.push({ from: rs[i - 1].t, to: rs[i].t, dLum: r2(rs[i].lum - rs[i - 1].lum), dLumPerTod: r2((rs[i].lum - rs[i - 1].lum) / dt), meanAbsDiff: r2(rs[i].meanAbsDiff), bandJump: Math.max(...rs[i].bands.map((b, k) => Math.abs(b - rs[i - 1].bands[k]))) }); } return st; };
    const coarse = analyse(0.01, t => Math.abs(t * 100 - Math.round(t * 100)) < 1e-6), fine = analyse(0.002, t => t >= 0.46 && t <= 0.54 + 1e-9 && Math.abs(t * 500 - Math.round(t * 500)) < 1e-6);
    const rate = s => Math.abs(s.dLumPerTod), worst = [...coarse].sort((a, b) => rate(b) - rate(a)), medRate = med(coarse.map(rate));
    const fineWorst = [...fine].sort((a, b) => rate(b) - rate(a))[0];
    const grad = rows.map(r => ({ t: r.t, g: r2(r.maxRowGrad), at: r2(r.maxRowGradAtFrac) }));
    const msAll = rows.map(r => r.ms);
    out.sweep[name] = { lumStart: r2(rows[0].lum), lumMid: r2(rows.find(r => r.t === 0.5)?.lum), lumEnd: r2(rows.at(-1)?.lum), medianAbsRatePerTod: r2(medRate), worstCoarse: worst.slice(0, 4).map(w => ({ ...w, rateOverMedian: r2(rate(w) / Math.max(1e-9, medRate)) })), worstFine: fineWorst ? { ...fineWorst, rateOverMedian: r2(rate(fineWorst) / Math.max(1e-9, medRate)) } : null, meanAbsDiffMax: r2(Math.max(...coarse.map(c => c.meanAbsDiff ?? 0))),
      renderReadMsP50: r2(med(msAll)), renderReadMsP95: r2(pct(msAll, 0.95)), renderReadMsMax: r2(Math.max(...msAll)), msByTod: rows.filter(r => Math.abs(r.t * 10 - Math.round(r.t * 10)) < 1e-6).map(r => [r.t, r2(r.ms)]), rowGradientHorizon: name === 'horizon' ? grad.filter(g => Math.abs(g.t * 10 - Math.round(g.t * 10)) < 1e-6) : undefined, rowGradMaxOverTod: r2(Math.max(...rows.map(r => r.maxRowGrad))), curve: rows.map(r => [r.t, r2(r.lum), r2(r.meanAbsDiff), ...r.bands.map(r2)]) };
    console.log('C', name, 'lum', out.sweep[name].lumStart, '->', out.sweep[name].lumEnd, 'worst coarse', JSON.stringify(worst[0]), 'median rate', r2(medRate), 'fine worst', JSON.stringify(fineWorst));
    out.sweep[name].__worst = worst.slice(0, 2).map(w => [w.from, w.to]); if (fineWorst) out.sweep[name].__worst.push([fineWorst.from, fineWorst.to]);
  }

  /* ───── D: ablation of the worst jumps ───── */
  out.ablation = [];
  const GROUPS = ['env', 'dome', 'fog', 'lights', 'exposure', 'materials'];
  for (const [name, js] of Object.entries(VIEWS)) {
    if (name === 'horizon') continue;
    await page.evaluate(js + '; 0'); await sleep(900);
    const pairs = out.sweep[name].__worst.slice(0, 3);
    for (const [ta, tb] of pairs) {
      const res = await page.evaluate(`(() => { const T = window.__nd, a = window.__iacovone, GR = ${JSON.stringify(GROUPS)};
        const lum = () => T.frame().lum;
        a.setTod(${ta}); lum(); const snapA = T.snapshot(); const LA = lum();
        a.setTod(${tb}); const LB = lum(); const total = LB - LA; const row = { ta: ${ta}, tb: ${tb}, lumA: LA, lumB: LB, jump: total, held: {} };
        for (const g of GR) { a.setTod(${ta}); lum(); a.setTod(${tb}); T.restore(snapA, g); row.held[g] = lum() - LA; }
        a.setTod(${tb}); for (const g of GR) T.restore(snapA, g); row.heldAll = lum() - LA; a.setTod(0); return row; })()`);
      const explained = Object.fromEntries(Object.entries(res.held).map(([g, d]) => [g, r2(res.jump - d)]));   // jump removed by holding g
      out.ablation.push({ view: name, ta, tb, lumA: r2(res.lumA), lumB: r2(res.lumB), jump: r2(res.jump), jumpWithGroupHeld: Object.fromEntries(Object.entries(res.held).map(([g, d]) => [g, r2(d)])), jumpRemovedByHolding: explained, jumpAllHeld: r2(res.heldAll) });
      console.log('D', name, ta, '->', tb, 'jump', r2(res.jump), 'removed by holding:', JSON.stringify(explained), 'all held ->', r2(res.heldAll));
    }
  }
  for (const k of Object.keys(out.sweep)) delete out.sweep[k].__worst;

  /* ───── captures around the day/night boundary (canvas only, hero) ───── */
  if (captures) {
    await page.evaluate(VIEWS.hero + '; 0'); await sleep(900);
    for (const t of [0.45, 0.5, 0.55, 1]) { await page.evaluate(`window.__iacovone.setTod(${t}); 0`); await sleep(500); await page.shot(join(outDir, 'captures', `night-${label}-hero-tod${String(t).replace('.', '')}.jpg`), 82); }
    await page.evaluate('window.__iacovone.setTod(0); 0');
  }

  /* ───── E: 20 cycles ───── */
  out.cycles = await page.evaluate(`(() => { const T = window.__nd, a = window.__iacovone, rows = [T.counts()]; for (let i = 0; i < 20; i++) { a.setTod(1); T.frame(); a.setTod(0); T.frame(); if (i % 5 === 4) rows.push(T.counts()); } return { samples: rows, grew: JSON.stringify(rows[0]) !== JSON.stringify(rows.at(-1)) }; })()`);
  console.log('E cycles', JSON.stringify(out.cycles));
  out.chrome = { processes: Number(execSync("pgrep -f 'remote-debugging-port' | wc -l").toString().trim()), uptime: execSync('uptime').toString().trim() };
  await writeFile(resolve(outDir, `night-${label}.json`), JSON.stringify(out, null, 1)); console.log('written', `night-${label}.json`);
} finally { await page.close(); }
