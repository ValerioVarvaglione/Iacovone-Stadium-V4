// R2 / PERF: does a boot-time warm-up of the night state remove the hitch of the FIRST day->night transition? Control vs warm-up, interleaved, fresh page each time.
// Warm-up (what the Lead would put in prewarmInteriors(), applied here IN-PAGE through the public hook, no src/ edit): setTod(1) -> render -> setTod(0) -> render, then back to the hero.
// Also records the quality profile (AUTO governor) before/after each transition, to test whether the rare multi-second stall seen once is a governor profile raise.
// Usage: node --experimental-websocket scripts/v10r2/night-warmup.mjs <url> <label> [--reps 4] [--out dir]
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../v9/cdp.mjs';
import { TOOLKIT } from './toolkit.mjs';
const args = process.argv.slice(2), [url0, label = 'warmup'] = args, opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const here = dirname(fileURLToPath(import.meta.url)), outDir = resolve(opt('--out', resolve(here, '../../../../docs/v10/r2/perf'))), REPS = Number(opt('--reps', 4));
const url = /[?&]intro=/.test(url0) ? url0 : url0 + (url0.includes('?') ? '&' : '?') + 'intro=0';
await mkdir(outDir, { recursive: true });
const med = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; }, r2 = x => +x.toFixed(2);
const page = await launch({ width: 1440, height: 900, dpr: 1 });
const out = { schema: 'iacovone-night-warmup/1', label, url, date: new Date().toISOString(), machine: 'Apple M1 8 GB, headless Chrome, desktop 1440x900 DPR1 (NOT a phone)', runs: [] };
try {
  const run = async (warm, rep) => {
    await page.send('Page.navigate', { url: 'about:blank' }); await sleep(300);
    await page.send('Network.enable'); await page.send('Network.setCacheDisabled', { cacheDisabled: true });
    await page.send('Page.navigate', { url });
    const t0 = Date.now(); while (Date.now() - t0 < 120000) { if (await page.evaluate('window.__iacovone?.state?.().loaded === true')) break; await sleep(200); }
    await page.evaluate('window.__iacovone.skipIntro(); window.__iacovone.seek("explore"); window.__iacovone.snap?.(); 0'); await sleep(2500);
    await page.evaluate(TOOLKIT); await page.evaluate('window.__nd.hook(); 0');
    let warmMs = null;
    if (warm) warmMs = await page.evaluate(`(() => { const a = window.__iacovone, t = performance.now(); a.setTod(1); a.renderer.render(a.scene, a.camera); a.setTod(0); a.renderer.render(a.scene, a.camera); a.seek('explore'); return performance.now() - t; })()`);
    await sleep(1500);
    const rec = { warm, rep, warmUpCostMs: warmMs == null ? null : r2(warmMs), transitions: [] };
    for (const [lab, tgt] of [['giorno->notte', 1], ['notte->giorno', 0], ['giorno->notte', 1], ['notte->giorno', 0]]) {
      const prof0 = await page.evaluate('window.__iacovone.diagnostics().profile');
      await page.evaluate(`(() => { const T = window.__nd; T.log = []; T.rec = true; window.__iacovone.setTodTarget(${tgt}); })(); 0`);
      const s = Date.now(); while (Date.now() - s < 6000) { if (await page.evaluate('Math.abs(window.__iacovone.state().tod - ' + tgt + ') < 1e-6')) break; await sleep(100); }
      await sleep(500);
      const L = await page.evaluate('(() => { window.__nd.rec = false; return window.__nd.log.map(x => [x.t, x.ms, x.tod, x.programs]); })()');
      const dts = []; for (let i = 1; i < L.length; i++) if (L[i][2] !== L[i - 1][2] || (L[i][2] > 0 && L[i][2] < 1)) dts.push(L[i][0] - L[i - 1][0]);
      const prof1 = await page.evaluate('window.__iacovone.diagnostics().profile');
      rec.transitions.push({ lab, first: rec.transitions.length === 0, frames: dts.length, dtP50: r2(med(dts)), dtMax: r2(Math.max(...dts)), hitchOver33: dts.filter(d => d > 33.4).length, cpuMax: r2(Math.max(...L.map(x => x[1]))), programs: [Math.min(...L.map(x => x[3])), Math.max(...L.map(x => x[3]))], profile: [prof0, prof1] });
    }
    out.runs.push(rec); console.log(warm ? 'WARM   ' : 'CONTROL', rep, 'warm-up cost', rec.warmUpCostMs, 'first d->n dtMax', rec.transitions[0].dtMax, 'hitch33', rec.transitions[0].hitchOver33, '| all dtMax', rec.transitions.map(t => t.dtMax).join('/'), 'profiles', rec.transitions.map(t => t.profile.join('>')).join(' '), 'prog', rec.transitions.map(t => t.programs.join('-')).join(' '));
  };
  for (let i = 0; i < REPS; i++) { await run(false, i); await run(true, i); }
  const first = w => out.runs.filter(r => r.warm === w).map(r => r.transitions[0].dtMax);
  out.summary = { firstDayNightMaxDt_control: first(false), firstDayNightMaxDt_warm: first(true), median_control: med(first(false)), median_warm: med(first(true)) };
  console.log(JSON.stringify(out.summary));
  await writeFile(resolve(outDir, `night-warmup-${label}.json`), JSON.stringify(out, null, 1));
} finally { await page.close(); }
