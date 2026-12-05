// Day/night transition probe: frame pacing, shader-program changes and long frames during the real transition (setTodTarget), per camera state.
// Usage: node --experimental-websocket scripts/v9/tod-probe.mjs <baseUrl> <outJson> [--mobile]
import { writeFile } from 'node:fs/promises'; import { resolve } from 'node:path';
import { launch, waitLoaded, sleep } from './cdp.mjs';
const args = process.argv.slice(2), mobile = args.includes('--mobile'); const [base, outArg] = args; const out = resolve(outArg);
const page = await launch({ port: 9700, width: mobile ? 390 : 1440, height: mobile ? 844 : 900, dpr: mobile ? 2 : 1, mobile });
await page.send('Page.navigate', { url: `${base}?intro=0` }); await waitLoaded(page); await sleep(2500);
await page.evaluate(`(() => { const a = window.__iacovone, r = a.renderer, o = r.render.bind(r); window.__f = []; window.__rec = false;
  r.render = (s, c) => { const shadowBefore = r.shadowMap.needsUpdate; const t0 = performance.now(); const p0 = r.info.programs.length; o(s, c); const t1 = performance.now(); if (window.__rec) window.__f.push({ t: t0, cpu: t1 - t0, programs: r.info.programs.length, newPrograms: r.info.programs.length - p0, tod: a.state().tod, shadow: shadowBefore }); }; 0; })()`);
const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s.length ? +s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))].toFixed(2) : null; };
const results = [];
async function run(name, setup) {
  await page.evaluate('window.__iacovone.skipIntro(); 0'); await page.evaluate(setup); await sleep(1500);
  for (const [dir, target] of [['day->night', 1], ['night->day', 0]]) {
    await page.evaluate(`window.__f = []; window.__rec = true; window.__iacovone.setTodTarget(${target}); 0`); await sleep(2600);
    const f = JSON.parse(await page.evaluate('window.__rec = false, JSON.stringify(window.__f)'));
    const iv = f.slice(1).map((x, i) => x.t - f[i].t).filter(v => v < 300), cpu = f.map(x => x.cpu);
    const worst = f.map((x, i) => ({ i, tod: +x.tod.toFixed(2), interval: i ? +(x.t - f[i - 1].t).toFixed(1) : null, cpu: +x.cpu.toFixed(1), newPrograms: x.newPrograms })).filter(x => x.interval > 25 || x.cpu > 12 || x.newPrograms > 0).slice(0, 12);
    results.push({ view: name, direction: dir, frames: f.length, p50: pct(iv, 0.5), p95: pct(iv, 0.95), p99: pct(iv, 0.99), max: iv.length ? +Math.max(...iv).toFixed(1) : null, cpuP50: pct(cpu, 0.5), cpuMax: cpu.length ? +Math.max(...cpu).toFixed(1) : null,
      newProgramsTotal: f.reduce((t, x) => t + x.newPrograms, 0), programsRange: [Math.min(...f.map(x => x.programs)), Math.max(...f.map(x => x.programs))], shadowUpdatesEveryFrame: f.filter(x => x.shadow).length, flaggedFrames: worst });
    console.log(name, dir, JSON.stringify({ frames: f.length, p50: results.at(-1).p50, p95: results.at(-1).p95, max: results.at(-1).max, cpuMax: results.at(-1).cpuMax, newPrograms: results.at(-1).newProgramsTotal, flagged: worst.length }));
  }
}
await run('explore', 'window.__iacovone.seek("explore"); 0');
await run('sector', 'window.__iacovone.seek("sector", { sector: "west" }); 0');
await run('immersive', 'window.__iacovone.seek("seats", { sector: "west", view: "preview" }); 0');
await writeFile(out, JSON.stringify({ schema: 'iacovone-tod-probe/1', date: new Date().toISOString(), emulated: { mobile }, results }, null, 2)); await page.close();
