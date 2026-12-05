// V9 memory management check: N automated cycles  Esterno -> Settore -> Area -> Posti(mappa) -> Anteprima -> Esterno  on the real app, rotating the four sectors.
// After every cycle a full GC is forced (CDP HeapProfiler.collectGarbage) and the resources are read: three.js geometries / textures / programs, JS heap.
// Usage: node --experimental-websocket scripts/v9/memory-cycles.mjs <baseUrl> <outJson> [--cycles 20] [--mobile] [--flights]   (--flights: real camera flights instead of instant jumps)
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { launch, waitLoaded, sleep } from './cdp.mjs';
const args = process.argv.slice(2), flag = n => args.includes(n), opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const [base, outArg] = args, out = resolve(outArg ?? '../../docs/v9/perf/memory-cycles.json'), cycles = Number(opt('--cycles', 20)), mobile = flag('--mobile'), flights = flag('--flights');
const page = await launch({ port: 9700 + (mobile ? 1 : 0), width: mobile ? 390 : 1440, height: mobile ? 844 : 900, dpr: mobile ? 2 : 1, mobile });
await page.send('Page.navigate', { url: `${base}${base.includes('?') ? '&' : '?'}intro=0&debug=1` }); await waitLoaded(page); await sleep(2500);
await page.evaluate('window.__iacovone.skipIntro(); 0');
const call = (js, ms = flights ? 9000 : 350) => page.evaluate(`${js}; 0`).then(async () => { if (flights) { for (let t = 0; t < 60 && await page.evaluate('window.__iacovone.state().travelling'); t++) await sleep(150); } await sleep(ms > 600 ? 500 : ms); });
const read = async () => { await page.send('HeapProfiler.collectGarbage'); await sleep(250);
  return page.evaluate(`(() => { const a = window.__iacovone, i = a.renderer.info; return { geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs?.length ?? null, heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(2), step: a.state().step }; })()`); };
const sectors = ['west', 'east', 'north', 'south'], opts = flights ? '{}' : '{ instant: true }';
await call(`window.__iacovone.go("explore", { instant: true })`); const start = await read(); const rows = [];
for (let c = 0; c < cycles; c++) {
  const sector = sectors[c % 4];
  await call(`window.__iacovone.go("explore", ${opts})`);
  await call(`window.__iacovone.go("sector", ${flights ? `{ sector: "${sector}" }` : `{ sector: "${sector}", instant: true }`})`);
  await call(`window.__iacovone.go("seats", { sector: "${sector}", view: "map"${flights ? '' : ', instant: true'} })`);
  await call(`window.__iacovone.go("seats", { sector: "${sector}", view: "preview"${flights ? '' : ', instant: true'} })`);
  await call(`window.__iacovone.go("explore", ${opts})`);
  rows.push({ cycle: c + 1, sector, ...(await read()) }); console.log(JSON.stringify(rows.at(-1)));
}
const refIndex = cycles >= 8 ? 3 : 0, first = rows[refIndex], last = rows.at(-1);      // reference = cycle 4: each of the four sectors has been visited once (their seat buffers exist)
const report = { schema: 'iacovone-memory-cycles/1', date: new Date().toISOString(), base, cycles, flights, mobile, gpu: await page.evaluate(`(() => { const c = document.createElement('canvas'), g = c.getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e.UNMASKED_RENDERER_WEBGL); })()`),
  start, rows, summary: { geometriesDelta: last.geometries - first.geometries, texturesDelta: last.textures - first.textures, programsDelta: last.programs - first.programs, heapDeltaMB: +(last.heapMB - first.heapMB).toFixed(2), heapStartMB: start.heapMB, heapEndMB: last.heapMB, heapMaxMB: Math.max(...rows.map(r => r.heapMB)) },
  referenceCycle: first.cycle, note: 'Lazy resources (per-sector seat buffers) are created on the first visit of each sector; the reference is therefore cycle 4 when 8+ cycles run, and the deltas compare the last cycle with it. GC forced before each reading.' };
await mkdir(dirname(out), { recursive: true }); await writeFile(out, JSON.stringify(report, null, 2)); console.log('SUMMARY', JSON.stringify(report.summary)); await page.close();
