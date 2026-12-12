// R3 / PERF: stall trace. One Chrome per run (fresh profile = empty HTTP and shader caches = FIRST visit), then the real UI path several times in the same session (= SUBSEQUENT visits),
// day and night, a quality-profile switch, and optionally a reload in the same profile (warm caches).
// Usage: node --experimental-websocket scripts/v10r3/stall-trace.mjs --label before-chrome-cold [--runs 3] [--url <full url>] [--mobile] [--cpu 4] [--quality AUTO|LOW|MEDIUM|HIGH]
//        [--reload] [--trace] [--max-load 3] [--no-night] [--no-quality] [--sector west] [--out docs/v10/r3/perf/raw] [--smoke]
// Output: <out>/<label>-run<N>.json  (frames, slow GL calls, LoAF, long tasks, new programs, phase marks, machine load before/after) and a one-line summary per run.
// Runs whose load average is above --max-load before or after are written with valid:false: do NOT use them for numbers (they are kept for the program/geometry counts only).
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
import { open, waitScene, waitCalm, machineLoad, runPath, clearSelection, readStats, gpuString, idle, sleep, traceStart, traceStop, summariseTrace } from './lib.mjs';

const args = process.argv.slice(2), flag = n => args.includes(n), opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const here = dirname(fileURLToPath(import.meta.url));
const label = opt('--label', 'trace'), runs = Number(opt('--runs', 1)), mobile = flag('--mobile'), cpu = Number(opt('--cpu', 1)), maxLoad = Number(opt('--max-load', 3));
const sector = opt('--sector', 'west'), otherSector = sector === 'west' ? 'east' : 'west', quality = opt('--quality', 'AUTO');
const outDir = resolve(opt('--out', resolve(here, '../../../../docs/v10/r3/perf/raw')));
const DEFAULT_URL = 'http://127.0.0.1:5199/?glb=r2-all&clad=P&env=v10&lp=low&int=v10&cam=fast&sb=v10&sky=B&night=r2&intro=0';
let url = opt('--url', DEFAULT_URL); if (quality !== 'AUTO' && !/[?&]quality=/.test(url)) url += `${url.includes('?') ? '&' : '?'}quality=${quality}`;
const noNight = flag('--no-night'), noQuality = flag('--no-quality'), doReload = flag('--reload'), doTrace = flag('--trace'), smoke = flag('--smoke');
await mkdir(outDir, { recursive: true });
const log = (...x) => console.log(new Date().toISOString().slice(11, 19), ...x);

async function oneRun(n) {
  const loadBefore = await waitCalm(maxLoad, smoke ? 0 : 90000);
  log(`run ${n}: load1 ${loadBefore.load1} (max ${maxLoad}) ${loadBefore.ok ? 'ok' : 'TOO HIGH'}`);
  const view = mobile ? { width: 390, height: 844, dpr: 2, mobile: true } : { width: 1440, height: 900, dpr: 1 };
  const { page, t0 } = await open({ url, ...view, cpu });
  const segments = []; let trace = null, traceOffset = null;
  try {
    if (doTrace) { await traceStart(page); }
    const loadMs = await waitScene(page); const bootWall = Date.now() - t0;
    const gpu = await gpuString(page), ua = await page.evaluate('navigator.userAgent'), href = await page.evaluate('location.href');
    await page.evaluate(`window.__st.mark('settle0'); window.__iacovone.skipIntro?.(); 0`); await sleep(2500);
    const bootCensus = await page.evaluate(`({ programs: window.__iacovone.renderer.info.programs.length, geometries: window.__iacovone.renderer.info.memory.geometries, textures: window.__iacovone.renderer.info.memory.textures, heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1), perfNowAtLoad: Math.round(performance.now()) })`);
    log(`loaded ${loadMs} ms (wall ${bootWall}), boot census`, JSON.stringify(bootCensus));
    const mk = lbl => page.evaluate(`window.__st.mark(${JSON.stringify(lbl)}); 0`);
    // ── day: first visit of the west sector, then second visit, then first visit of another sector
    await runPath(page, { sector, tag: 'day1', log });
    await clearSelection(page); await runPath(page, { sector, tag: 'day2', log });
    if (!smoke) { await clearSelection(page); await runPath(page, { sector: otherSector, tag: `day-${otherSector}1`, log }); }
    // ── quality profile switch at rest, then a flight right after it (recompiles show up here)
    if (!noQuality && !smoke) {
      for (const p of ['LOW', 'MEDIUM', 'HIGH', 'MEDIUM']) {
        await mk(`q:set-${p}`); await page.evaluate(`window.__iacovone.setProfile(${JSON.stringify(p)}); 0`); await sleep(1400);
        await mk(`q:flight-after-${p}`); await page.evaluate(`window.__iacovone.go('sector',{sector:'${sector}'}); 0`); await idle(page, 9000); await page.evaluate(`window.__iacovone.go('explore'); 0`); await idle(page, 9000, 700);
      }
    }
    // ── night: transition at rest in the hero view, then the path (first night visit) and again (second night visit)
    if (!noNight) {
      await mk('night:transition'); await page.evaluate('window.__iacovone.setTodTarget(1); 0'); await sleep(2600);
      await clearSelection(page); await runPath(page, { sector, tag: 'night1', log });
      if (!smoke) { await clearSelection(page); await runPath(page, { sector, tag: 'night2', log }); }
      await mk('day:transition'); await page.evaluate('window.__iacovone.setTodTarget(0); 0'); await sleep(2600);
    }
    await mk('end'); await sleep(600);
    const end = await page.evaluate(`({ programs: window.__iacovone.renderer.info.programs.length, geometries: window.__iacovone.renderer.info.memory.geometries, textures: window.__iacovone.renderer.info.memory.textures, heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1), diag: (() => { const d = window.__iacovone.diagnostics(); return { profile: d.profile, dpr: d.dpr, quality: d.quality }; })() })`);
    segments.push({ name: 'session', stats: await readStats(page) });
    if (doTrace) {
      await page.evaluate(`performance.mark('r3-sync'); 0`); const nowAt = await page.evaluate('performance.now()');
      const evs = await traceStop(page, page.events); const sync = evs.find(e => e.name === 'r3-sync');
      traceOffset = sync ? sync.ts / 1000 - nowAt : null; trace = { offsetMs: traceOffset, events: summariseTrace(evs) };
    }
    // ── reload in the same profile: warm HTTP + shader caches
    let reload = null;
    if (doReload) {
      await page.send('Page.navigate', { url }); const t1 = Date.now(); const lm = await waitScene(page);
      await page.evaluate(`window.__st.mark('rl:settle'); window.__iacovone.skipIntro?.(); 0`); await sleep(2500);
      await runPath(page, { sector, tag: 'rl1', log, back: true }); await mk('rl:end'); await sleep(500);
      reload = { loadMs: lm, wallMs: Date.now() - t1 }; segments.push({ name: 'reload', stats: await readStats(page) });
    }
    const loadAfter = machineLoad();
    const valid = loadBefore.ok && loadAfter.load1 <= maxLoad;
    const out = { schema: 'iacovone-r3-stall-trace/1', label, run: n, valid, url: href, quality, mobile, cpuThrottle: cpu, viewport: view, gpu, ua, loadMs, bootWallMs: bootWall, bootCensus, end, reload, loadBefore, loadAfter, trace, segments, date: new Date().toISOString(),
      note: mobile ? 'EMULATED mobile (viewport/DPR/touch' + (cpu > 1 ? ` + CPU throttle x${cpu}` : '') + ') on the desktop M1 GPU: not a phone' : 'desktop 1440x900 DPR1, real Apple M1 GPU via ANGLE/Metal' };
    const file = resolve(outDir, `${label}-run${n}.json`); await writeFile(file, JSON.stringify(out));
    const fr = segments[0].stats.frames; log(`run ${n} saved ${file} frames ${fr.length} valid ${valid} loadAfter ${loadAfter.load1}`);
    return out;
  } finally { await page.close(); }
}
for (let n = 1; n <= runs; n++) await oneRun(n);
