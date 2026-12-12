// R3 ASSET: cold-load timeline in headless Chrome with emulated slow 4G (CDP Network.emulateNetworkConditions). EMULATION, not a phone: the GPU is the Apple M1.
// Usage: node --experimental-websocket scripts/v10r3-asset/cold-load.mjs --root <vite build dir> [--public <public dir>] --query '<search>' --label <name> --out <file.json> [--net slow4g|fast4g|none] [--mobile] [--wait 120]
// Slow 4G = the Lighthouse profile: 1.6 Mbit/s down, 750 kbit/s up, 150 ms RTT. Bodies are served gzip-9 (GitHub Pages serves gzip). Every run uses a fresh Chrome profile (cold cache).
import { launch, sleep } from '../v9/cdp.mjs'; import { serve } from './serve-gz.mjs'; import { writeFile } from 'node:fs/promises'; import { resolve } from 'node:path';
const args = process.argv.slice(2), opt = (name, def = null) => { const i = args.indexOf(`--${name}`); return i < 0 ? def : (args[i + 1]?.startsWith('--') ? true : args[i + 1] ?? true); };
const root = resolve(opt('root')), pub = opt('public') ? resolve(opt('public')) : null, query = opt('query', ''), label = opt('label', 'run'), out = opt('out'), net = opt('net', 'slow4g'), mobile = args.includes('--mobile'), waitS = Number(opt('wait', 150));
const NETS = { slow4g: { latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 }, fast4g: { latency: 40, downloadThroughput: 9e6 / 8, uploadThroughput: 9e6 / 8 }, none: null };
const server = await serve(pub ? [root, pub] : [root]);
const page = await launch(mobile ? { width: 390, height: 844, dpr: 2, mobile: true } : { width: 1440, height: 900, dpr: 1 });
const { send, evaluate, events } = page;
await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
const RECORDER = `(() => { const t = window.__cold = { marks: {}, samples: [] }; const mark = (k, v) => { if (!(k in t.marks)) t.marks[k] = Math.round(performance.now()); };
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) mark(e.name === 'first-contentful-paint' ? 'fcp' : 'fp', 0); }).observe({ type: 'paint', buffered: true }); } catch {}
  const poll = () => { const app = document.getElementById('app'), a = window.__iacovone, s = a?.state?.(), as = a?.assets;
    if (document.readyState !== 'loading') mark('domReady');
    if (window.__booking) mark('uiCode');                                   // main-premium.js executed: sheet, step machine, seat selection model exist
    if (app?.dataset.scene === '3d') mark('uiUnlocked');                    // loading screen gone, sector/seat selection enabled
    if (app?.dataset.scene === 'flat') mark('flat');
    if (s?.loaded) mark('sceneLoaded'); if (s?.introDone) mark('introDone');
    if (as?.core?.loaded) mark('coreLoaded'); if (as?.complete) mark('allComplete');
    for (const part of (as?.parts ?? [])) if (part.adopted) mark('part_' + part.name);
    t.samples.length < 4000 && t.samples.push([Math.round(performance.now()), app?.dataset.scene ?? null, s?.loaded ?? null]); };
  setInterval(poll, 20); })();`;
await send('Page.addScriptToEvaluateOnNewDocument', { source: RECORDER });
if (NETS[net]) await send('Network.emulateNetworkConditions', { offline: false, ...NETS[net] });
const reqs = new Map();
page.events.length = 0;
const t0 = Date.now(); await send('Page.navigate', { url: `http://127.0.0.1:${server.port}/index.html${query ? (query.startsWith('?') ? query : `?${query}`) : ''}` });
let doneAt = null, lastNet = Date.now(), seen = 0;
const drain = () => { for (; seen < events.length; seen++) { const m = events[seen]; const p = m.params;
  if (m.method === 'Network.requestWillBeSent') { reqs.set(p.requestId, { url: p.request.url.replace(/^http:\/\/127\.0\.0\.1:\d+/, ''), start: p.timestamp, type: p.type }); lastNet = Date.now(); }
  else if (m.method === 'Network.responseReceived') { const r = reqs.get(p.requestId); if (r) { r.status = p.response.status; r.mime = p.response.mimeType; } }
  else if (m.method === 'Network.loadingFinished') { const r = reqs.get(p.requestId); if (r) { r.end = p.timestamp; r.encoded = p.encodedDataLength; } lastNet = Date.now(); }
  else if (m.method === 'Network.loadingFailed') { const r = reqs.get(p.requestId); if (r) { r.failed = p.errorText; } } } };
while ((Date.now() - t0) / 1000 < waitS) {
  await sleep(500); drain();
  const m = await evaluate('JSON.stringify({ marks: window.__cold?.marks, assets: window.__iacovone?.assets ? { complete: window.__iacovone.assets.complete, failed: window.__iacovone.assets.failed } : null, loaded: window.__iacovone?.state?.().loaded ?? null })');
  const s = m && !m.error ? JSON.parse(m) : null;
  const finished = s && (s.assets ? s.assets.complete : s.marks?.sceneLoaded != null);
  if (finished && !doneAt) doneAt = Date.now();
  if (doneAt && Date.now() - doneAt > 4000 && Date.now() - lastNet > 3000) break;          // everything adopted and the network is quiet
  if (s?.marks?.flat) break;
}
drain();
const cold = JSON.parse(await evaluate('JSON.stringify({ marks: window.__cold.marks, assets: window.__iacovone?.assets ?? null, state: window.__iacovone?.state?.() ?? null, gpu: window.__iacovone?.renderer ? window.__iacovone.renderer.info.memory : null, programs: window.__iacovone?.renderer?.info.programs?.length ?? null })') ?? 'null');
// optionally prove that a seat can be selected through the booking model at the moment the UI is unlocked
let selectCheck = null; try { selectCheck = await evaluate(`(() => { const b = window.__booking; if (!b) return null; const idx = b.selection; const ids = idx.ids?.() ?? []; return { selectedBefore: ids.length }; })()`); } catch { /* optional */ }
const base = Math.min(...[...reqs.values()].map(r => r.start));
const rows = [...reqs.values()].filter(r => r.end).map(r => ({ url: r.url, type: r.type, status: r.status, encoded: r.encoded, startMs: Math.round((r.start - base) * 1000), endMs: Math.round((r.end - base) * 1000) })).sort((a, b) => a.endMs - b.endMs);
const sum = list => list.reduce((s, r) => s + (r.encoded ?? 0), 0);
const result = { label, net, mobileEmulation: mobile, query, gpuNote: 'Apple M1 desktop GPU (headless Chrome); network emulated via CDP, NOT a phone', machineLoad: (await import('node:os')).loadavg(),
  marks: cold.marks, assets: cold.assets, state: cold.state, rendererMemory: cold.gpu, programs: cold.programs, transferBytes: sum(rows), requests: rows, serverLog: server.log.length, selectCheck };
// bytes finished before each mark
for (const key of Object.keys(cold.marks ?? {})) result[`bytesBefore_${key}`] = sum(rows.filter(r => r.endMs <= cold.marks[key]));
if (out) await writeFile(resolve(out), JSON.stringify(result, null, 1));
console.log(JSON.stringify({ label, net, marks: cold.marks, transferBytes: result.transferBytes, programs: cold.programs, flat: cold.marks?.flat ?? null }, null, 1));
await page.close(); await server.close(); process.exit(0);
